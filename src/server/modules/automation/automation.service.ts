import {
  emailConfigSchema,
  webhookConfigSchema,
  type EmailConfig,
  type WebhookConfig,
  type WebhookEvent,
} from "@/shared/schemas/automation.schema";
import type { AnswerValue } from "@/shared/schemas/submission.schema";
import type {
  AutomationDeliveryRow,
  FormRow,
  SubmissionRow,
} from "../../database";
import type { SubmissionCreatedEvent } from "../../common/events/automation-bus";
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "../../common/exceptions/http.exception";
import { AutomationRepository } from "./automation.repository";
import {
  buildWebhookHeaders,
  buildWebhookPayload,
  parseWebhookConfig,
  postWebhookWithRetry,
} from "./webhook.service";
import {
  deliverEmail,
  formatAnswerValue,
  parseEmailConfig,
  type EmailAnswerLine,
} from "./email.service";

export interface AutomationConfigResponse {
  webhook: WebhookConfig;
  email: EmailConfig;
}

export interface AutomationDeliveryView {
  id: string;
  channel: "webhook" | "email";
  event: string;
  target: string;
  status: "pending" | "delivered" | "failed";
  statusCode: number | null;
  error: string | null;
  attempts: number;
  createdAt: number;
  deliveredAt: number | null;
}

/**
 * A pending delivery older than this was left behind by a stopped Worker. It is
 * longer than the slowest in-flight webhook (3 attempts x 30 s timeout + backoff),
 * so a live request is never re-run.
 */
const STALE_PENDING_MS = 5 * 60_000;
const RECONCILE_BATCH_SIZE = 50;

export interface AutomationServiceOptions {
  /** Resend API key resolved from the Worker env at call time. */
  resendApiKey?: string;
}

/** Maps a delivery row into the API shape returned to the owner. */
export function mapDeliveryRow(row: AutomationDeliveryRow): AutomationDeliveryView {
  return {
    id: row.id,
    channel: row.channel,
    event: row.event,
    target: row.target,
    status: row.status,
    statusCode: row.statusCode,
    error: row.error,
    attempts: row.attempts,
    createdAt: row.createdAt,
    deliveredAt: row.deliveredAt,
  };
}

function newDelivery(
  input: Pick<AutomationDeliveryRow, "formId" | "submissionId" | "channel" | "event" | "target">
): AutomationDeliveryRow {
  return {
    ...input,
    id: crypto.randomUUID(),
    status: "pending",
    statusCode: null,
    error: null,
    attempts: 0,
    createdAt: Date.now(),
    deliveredAt: null,
  };
}

function settle(
  result: { ok: boolean; statusCode: number | null; error: string | null },
  attempts: number
) {
  return {
    status: result.ok ? ("delivered" as const) : ("failed" as const),
    statusCode: result.statusCode,
    error: result.error,
    attempts,
    deliveredAt: result.ok ? Date.now() : null,
  };
}

/** Rebuilds the bus event from stored rows so a redelivery sends the same answers. */
function toSubmissionEvent(form: FormRow, submission: SubmissionRow): SubmissionCreatedEvent {
  const stored = JSON.parse(submission.answersJson) as Record<string, { value: AnswerValue }>;
  return {
    formId: form.id,
    submissionId: submission.id,
    submittedAt: submission.submittedAt,
    respondentEmail: submission.respondentEmail,
    respondentName: submission.respondentName,
    answers: Object.fromEntries(Object.entries(stored).map(([id, entry]) => [id, entry.value])),
    form: {
      id: form.id,
      slug: form.slug,
      title: form.title,
      webhookJson: form.webhookJson,
      emailJson: form.emailJson,
      aiJson: form.aiJson,
    },
  };
}

export class AutomationService {
  constructor(
    private readonly repo: AutomationRepository,
    private readonly options: AutomationServiceOptions = {}
  ) {}

  async getConfig(ownerId: string, formId: string): Promise<AutomationConfigResponse> {
    const form = await this.assertOwnedForm(ownerId, formId);
    return {
      webhook: parseWebhookConfig(form.webhookJson),
      email: parseEmailConfig(form.emailJson),
    };
  }

  async saveWebhookConfig(
    ownerId: string,
    formId: string,
    config: WebhookConfig
  ): Promise<WebhookConfig> {
    await this.assertOwnedForm(ownerId, formId);
    const parsed = webhookConfigSchema.parse(config);
    await this.repo.updateWebhookConfig(formId, JSON.stringify(parsed));
    return parsed;
  }

  async saveEmailConfig(
    ownerId: string,
    formId: string,
    config: EmailConfig
  ): Promise<EmailConfig> {
    await this.assertOwnedForm(ownerId, formId);
    const parsed = emailConfigSchema.parse(config);
    await this.repo.updateEmailConfig(formId, JSON.stringify(parsed));
    return parsed;
  }

  async listDeliveries(
    ownerId: string,
    formId: string
  ): Promise<{ deliveries: AutomationDeliveryView[] }> {
    const form = await this.assertOwnedForm(ownerId, formId);
    await this.resendStalePending(form);
    const rows = await this.repo.listDeliveries(formId, 50);
    return { deliveries: rows.map(mapDeliveryRow) };
  }

  /**
   * Re-runs one failed delivery. The delivery id is reused as the idempotency
   * key, so receivers that dedupe do not process the same submission twice.
   */
  async retryDelivery(
    ownerId: string,
    formId: string,
    deliveryId: string
  ): Promise<{ delivery: AutomationDeliveryView }> {
    const form = await this.assertOwnedForm(ownerId, formId);
    const row = await this.repo.findDelivery(formId, deliveryId);
    if (!row) throw new NotFoundException("Delivery not found.");
    if (row.status !== "failed") {
      throw new ConflictException("Only failed deliveries can be retried.");
    }
    if (!row.submissionId) {
      throw new ConflictException("Test deliveries cannot be retried.");
    }
    if (!(await this.repo.markDeliveryRetrying(formId, deliveryId))) {
      throw new ConflictException("This delivery is already being retried.");
    }
    await this.resend(form, [row]);
    const updated = await this.repo.findDelivery(formId, deliveryId);
    return { delivery: mapDeliveryRow(updated!) };
  }

  /**
   * Sends a sample webhook using the stored (or supplied) config so the owner
   * can verify their endpoint before going live.
   */
  async testWebhook(
    ownerId: string,
    formId: string,
    override?: WebhookConfig
  ): Promise<{
    ok: boolean;
    statusCode: number | null;
    error: string | null;
    attempts: number;
  }> {
    const form = await this.assertOwnedForm(ownerId, formId);
    const config = override
      ? webhookConfigSchema.parse(override)
      : parseWebhookConfig(form.webhookJson);

    const url = config.url.trim();
    if (!url) {
      throw new NotFoundException("No webhook URL is configured for this form.");
    }

    const now = Date.now();
    const dummyEvent: SubmissionCreatedEvent = {
      formId: form.id,
      submissionId: "test-submission",
      submittedAt: now,
      respondentEmail: "test@example.com",
      respondentName: "EdgeForm Test",
      answers: { sample_field: "sample answer" },
      form: {
        id: form.id,
        slug: form.slug,
        title: form.title,
        webhookJson: form.webhookJson,
        emailJson: form.emailJson,
        aiJson: form.aiJson,
      },
    };

    const payload = buildWebhookPayload({
      event: dummyEvent,
      eventName: config.events[0],
      fieldLabels: { sample_field: "Sample question" },
      now,
    });
    const body = JSON.stringify(payload);
    const headers = await buildWebhookHeaders(config, body);
    const id = crypto.randomUUID();

    const result = await postWebhookWithRetry({
      url,
      body,
      headers,
      timeoutMs: config.timeoutMs,
      idempotencyKey: id,
    });

    await this.repo.recordDelivery({
      id,
      formId: form.id,
      submissionId: null,
      channel: "webhook",
      event: "webhook.test",
      target: url,
      status: result.ok ? "delivered" : "failed",
      statusCode: result.statusCode,
      error: result.error,
      attempts: result.attempts,
      createdAt: now,
      deliveredAt: result.ok ? Date.now() : null,
    });

    return result;
  }

  /**
   * A persisted submission completes the funnel. Deliver one webhook per
   * selected event even when browser funnel telemetry is unavailable.
   */
  async deliverWebhook(event: SubmissionCreatedEvent): Promise<void> {
    const config = parseWebhookConfig(event.form.webhookJson);
    const url = config.url.trim();
    if (!config.enabled || !url || config.events.length === 0) return;

    const fieldLabels = await this.repo.getFieldLabels(event.formId);
    const deliveries = await Promise.allSettled(
      Array.from(new Set(config.events), async (eventName) => {
        const row = newDelivery({
          formId: event.formId,
          submissionId: event.submissionId,
          channel: "webhook",
          event: eventName,
          target: url,
        });
        await this.repo.recordDelivery(row);
        await this.runDelivery(row, event, fieldLabels);
      })
    );
    for (const delivery of deliveries) {
      if (delivery.status === "rejected") throw delivery.reason;
    }
  }

  /**
   * Event-bus handler for email notifications. Never throws; failures are
   * logged in `automation_deliveries`.
   */
  async deliverEmailNotification(event: SubmissionCreatedEvent): Promise<void> {
    const config = parseEmailConfig(event.form.emailJson);
    if (!config.enabled) return;
    if (!config.recipientEmail.trim()) return;

    const row = newDelivery({
      formId: event.formId,
      submissionId: event.submissionId,
      channel: "email",
      event: "submission.created",
      target: config.recipientEmail,
    });
    await this.repo.recordDelivery(row);
    await this.runDelivery(row, event, await this.repo.getFieldLabels(event.formId));
  }

  /**
   * Sends one stored delivery and records the outcome. The row is already
   * `pending`, so a Worker stop during the send leaves it for reconciliation.
   */
  private async runDelivery(
    row: AutomationDeliveryRow,
    event: SubmissionCreatedEvent,
    fieldLabels: Record<string, string>
  ): Promise<void> {
    if (row.channel === "webhook") {
      const config = parseWebhookConfig(event.form.webhookJson);
      const body = JSON.stringify(
        buildWebhookPayload({
          event,
          eventName: row.event as WebhookEvent,
          fieldLabels,
          now: Date.now(),
        })
      );
      const result = await postWebhookWithRetry({
        url: row.target,
        body,
        headers: await buildWebhookHeaders(config, body),
        timeoutMs: config.timeoutMs,
        idempotencyKey: row.id,
      });
      await this.repo.updateDelivery(row.id, settle(result, row.attempts + result.attempts));
      return;
    }

    const config = parseEmailConfig(event.form.emailJson);
    const lines: EmailAnswerLine[] = Object.entries(event.answers).map(
      ([fieldId, value]) => ({
        label: fieldLabels[fieldId] ?? fieldId,
        value: formatAnswerValue(value),
      })
    );
    const result = await deliverEmail({
      config,
      event,
      lines,
      resendApiKey: this.options.resendApiKey,
      idempotencyKey: row.id,
    });
    await this.repo.updateDelivery(row.id, {
      ...settle(result, row.attempts + 1),
      target: result.mailtoLink ?? config.recipientEmail,
    });
  }

  /** Re-runs deliveries left pending past the threshold, in batched reads. */
  private async resendStalePending(form: FormRow): Promise<void> {
    const now = Date.now();
    const createdBefore = now - STALE_PENDING_MS;
    const stale = await this.repo.listStalePendingDeliveries(
      form.id,
      createdBefore,
      RECONCILE_BATCH_SIZE
    );
    // Claim before sending: a concurrent list call that also read the row loses here.
    const claims = await Promise.all(
      stale.map((row) => this.repo.claimStaleDelivery(form.id, row.id, createdBefore, now))
    );
    await this.resend(form, stale.filter((_, index) => claims[index]));
  }

  /** Rebuilds each event from its submission and runs it. One batch read per list. */
  private async resend(form: FormRow, rows: AutomationDeliveryRow[]): Promise<void> {
    if (rows.length === 0) return;
    const [submissions, fieldLabels] = await Promise.all([
      this.repo.findSubmissions(rows.flatMap((row) => (row.submissionId ? [row.submissionId] : []))),
      this.repo.getFieldLabels(form.id),
    ]);
    const byId = new Map(submissions.map((submission) => [submission.id, submission]));
    const results = await Promise.allSettled(
      rows.map(async (row) => {
        const submission = row.submissionId ? byId.get(row.submissionId) : undefined;
        if (!submission) {
          await this.repo.updateDelivery(row.id, {
            status: "failed",
            error: "The submission for this delivery no longer exists.",
          });
          return;
        }
        await this.runDelivery(row, toSubmissionEvent(form, submission), fieldLabels);
      })
    );
    for (const result of results) {
      if (result.status === "rejected") {
        console.error("[automation] redelivery failed", result.reason);
      }
    }
  }

  private async assertOwnedForm(ownerId: string, formId: string) {
    const form = await this.repo.findFormById(formId);
    if (!form) {
      throw new NotFoundException("Form not found.");
    }
    if (form.ownerId !== ownerId) {
      throw new ForbiddenException("You do not have access to this form.");
    }
    return form;
  }
}

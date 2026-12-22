import {
  emailConfigSchema,
  webhookConfigSchema,
  type EmailConfig,
  type WebhookConfig,
} from "@/shared/schemas/automation.schema";
import type { AutomationDeliveryRow } from "../../database";
import type { SubmissionCreatedEvent } from "../../common/events/automation-bus";
import {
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
    await this.assertOwnedForm(ownerId, formId);
    const rows = await this.repo.listDeliveries(formId, 50);
    return { deliveries: rows.map(mapDeliveryRow) };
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
      fieldLabels: { sample_field: "Sample question" },
      now,
    });
    const body = JSON.stringify(payload);
    const headers = await buildWebhookHeaders(config, body);

    const result = await postWebhookWithRetry({
      url,
      body,
      headers,
      timeoutMs: config.timeoutMs,
    });

    await this.repo.recordDelivery({
      id: crypto.randomUUID(),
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
   * Event-bus handler for outbound webhooks. Never throws: every failure is
   * recorded in `automation_deliveries` so a broken endpoint cannot break the
   * submission flow.
   */
  async deliverWebhook(event: SubmissionCreatedEvent): Promise<void> {
    const config = parseWebhookConfig(event.form.webhookJson);
    if (!config.enabled) return;
    if (!config.events.includes("submission.created")) return;
    const url = config.url.trim();
    if (!url) return;

    const now = Date.now();
    const fieldLabels = await this.repo.getFieldLabels(event.formId);
    const payload = buildWebhookPayload({ event, fieldLabels, now });
    const body = JSON.stringify(payload);
    const headers = await buildWebhookHeaders(config, body);

    const result = await postWebhookWithRetry({
      url,
      body,
      headers,
      timeoutMs: config.timeoutMs,
    });

    await this.repo.recordDelivery({
      id: crypto.randomUUID(),
      formId: event.formId,
      submissionId: event.submissionId,
      channel: "webhook",
      event: "submission.created",
      target: url,
      status: result.ok ? "delivered" : "failed",
      statusCode: result.statusCode,
      error: result.error,
      attempts: result.attempts,
      createdAt: now,
      deliveredAt: result.ok ? Date.now() : null,
    });
  }

  /**
   * Event-bus handler for email notifications. Never throws; failures are
   * logged in `automation_deliveries`.
   */
  async deliverEmailNotification(event: SubmissionCreatedEvent): Promise<void> {
    const config = parseEmailConfig(event.form.emailJson);
    if (!config.enabled) return;
    if (!config.recipientEmail.trim()) return;

    const now = Date.now();
    const fieldLabels = await this.repo.getFieldLabels(event.formId);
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
    });

    await this.repo.recordDelivery({
      id: crypto.randomUUID(),
      formId: event.formId,
      submissionId: event.submissionId,
      channel: "email",
      event: "submission.created",
      target: result.mailtoLink ?? config.recipientEmail,
      status: result.ok ? "delivered" : "failed",
      statusCode: result.statusCode,
      error: result.error,
      attempts: 1,
      createdAt: now,
      deliveredAt: result.ok ? Date.now() : null,
    });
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

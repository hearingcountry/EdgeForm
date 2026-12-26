import {
  DEFAULT_EMAIL_CONFIG,
  emailConfigSchema,
  type EmailConfig,
} from "@/shared/schemas/automation.schema";
import type { SubmissionCreatedEvent } from "../../common/events/automation-bus";

/**
 * Email notification delivery for the automation module.
 *
 * Three providers are supported:
 * - "resend": POST to the Resend API using `RESEND_API_KEY`.
 * - "mailto": the owner gets a ready-to-send `mailto:` link (no server send).
 * - "webhook": POST the notification payload to `config.url`.
 *
 * The pure helpers below are exported for unit testing.
 */

const RESEND_ENDPOINT = "https://api.resend.com/emails";
const FROM_ADDRESS = "EdgeForm <notifications@edgeform.dev>";
const USER_AGENT = "EdgeForm/1.0";

/** Parses the `forms.email_json` column, falling back to safe defaults. */
export function parseEmailConfig(raw: string): EmailConfig {
  try {
    return emailConfigSchema.parse(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_EMAIL_CONFIG };
  }
}

/**
 * Replaces `{formTitle}`, `{respondentEmail}`, and `{submissionId}` placeholders
 * inside a subject/body template. Unknown placeholders are left untouched.
 */
export function renderEmailTemplate(
  template: string,
  vars: {
    formTitle: string;
    respondentEmail: string;
    submissionId: string;
  }
): string {
  return template
    .replace(/\{formTitle\}/g, vars.formTitle)
    .replace(/\{respondentEmail\}/g, vars.respondentEmail)
    .replace(/\{submissionId\}/g, vars.submissionId);
}

export interface EmailAnswerLine {
  label: string;
  value: string;
}

/** Formats a raw answer value into a single human-readable line. */
export function formatAnswerValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.map((v) => String(v)).join(", ");
  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .map(([key, val]) => `${key}: ${String(val)}`)
      .join("; ");
  }
  return String(value);
}

/** Builds the plain-text answer summary appended when `includeAnswers` is on. */
export function buildAnswerSummary(lines: EmailAnswerLine[]): string {
  if (lines.length === 0) return "";
  return lines
    .map((line) => `- ${line.label}: ${line.value || "(kosong)"}`)
    .join("\n");
}

export interface RenderedEmail {
  subject: string;
  body: string;
}

/** Renders the subject/body (including optional answer summary) for an event. */
export function renderEmail(
  config: EmailConfig,
  event: SubmissionCreatedEvent,
  lines: EmailAnswerLine[]
): RenderedEmail {
  const vars = {
    formTitle: event.form.title,
    respondentEmail: event.respondentEmail ?? "",
    submissionId: event.submissionId,
  };
  const subject = renderEmailTemplate(config.subject, vars) || `New response for ${event.form.title}`;
  const header = config.body ? renderEmailTemplate(config.body, vars) : "";
  const summary = config.includeAnswers ? buildAnswerSummary(lines) : "";
  const body = [header, summary].filter(Boolean).join("\n\n");
  return { subject, body };
}

/** Builds a `mailto:` link so the owner can send the notification from their client. */
export function buildMailtoLink(input: {
  recipientEmail: string;
  subject: string;
  body: string;
}): string {
  const params = new URLSearchParams();
  params.set("subject", input.subject);
  params.set("body", input.body);
  return `mailto:${input.recipientEmail}?${params.toString()}`;
}

export interface EmailDeliveryResult {
  ok: boolean;
  statusCode: number | null;
  error: string | null;
  /** Populated for the "mailto" provider so the owner can open it. */
  mailtoLink: string | null;
}

/**
 * Delivers the notification via the configured provider. A missing
 * `RESEND_API_KEY` is not fatal: it is recorded as a failed delivery with a
 * clear, actionable message.
 */
export async function deliverEmail(input: {
  config: EmailConfig;
  event: SubmissionCreatedEvent;
  lines: EmailAnswerLine[];
  resendApiKey?: string;
  /** Delivery id; a retry reuses it so Resend does not send the email twice. */
  idempotencyKey: string;
}): Promise<EmailDeliveryResult> {
  const { config, event, lines } = input;
  const { subject, body } = renderEmail(config, event, lines);

  if (config.provider === "mailto") {
    return {
      ok: true,
      statusCode: null,
      error: null,
      mailtoLink: buildMailtoLink({
        recipientEmail: config.recipientEmail,
        subject,
        body,
      }),
    };
  }

  if (config.provider === "webhook") {
    const url = config.url?.trim();
    if (!url) {
      return {
        ok: false,
        statusCode: null,
        error: "Email provider is set to webhook but no URL is configured.",
        mailtoLink: null,
      };
    }
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": USER_AGENT,
          "Idempotency-Key": input.idempotencyKey,
        },
        body: JSON.stringify({
          event: "submission.created",
          to: config.recipientEmail,
          subject,
          body,
          form: { id: event.form.id, slug: event.form.slug, title: event.form.title },
          submission: {
            id: event.submissionId,
            submittedAt: event.submittedAt,
            respondentEmail: event.respondentEmail,
            respondentName: event.respondentName,
          },
        }),
        signal: AbortSignal.timeout(8000),
      });
      return response.ok
        ? { ok: true, statusCode: response.status, error: null, mailtoLink: null }
        : {
            ok: false,
            statusCode: response.status,
            error: `Email webhook responded with ${response.status}`,
            mailtoLink: null,
          };
    } catch (error) {
      return {
        ok: false,
        statusCode: null,
        error:
          error instanceof Error
            ? `Could not reach email webhook: ${error.message}`
            : "Could not reach email webhook.",
        mailtoLink: null,
      };
    }
  }

  // provider === "resend"
  const apiKey = input.resendApiKey?.trim();
  if (!apiKey) {
    return {
      ok: false,
      statusCode: null,
      error:
        "RESEND_API_KEY is not configured. Add it via `wrangler secret put RESEND_API_KEY` or switch the provider to mailto/webhook.",
      mailtoLink: null,
    };
  }

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "Idempotency-Key": input.idempotencyKey,
      },
      body: JSON.stringify({
        from: FROM_ADDRESS,
        to: [config.recipientEmail],
        subject,
        text: body || subject,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (response.ok) {
      return { ok: true, statusCode: response.status, error: null, mailtoLink: null };
    }
    const detail = await response.text().catch(() => "");
    return {
      ok: false,
      statusCode: response.status,
      error: `Resend responded with ${response.status}. ${detail.slice(0, 200)}`,
      mailtoLink: null,
    };
  } catch (error) {
    return {
      ok: false,
      statusCode: null,
      error:
        error instanceof Error
          ? `Could not reach Resend: ${error.message}`
          : "Could not reach Resend.",
      mailtoLink: null,
    };
  }
}

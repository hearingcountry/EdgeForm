import {
  DEFAULT_WEBHOOK_CONFIG,
  webhookConfigSchema,
  type WebhookConfig,
  type WebhookEvent,
} from "@/shared/schemas/automation.schema";
import type { SubmissionCreatedEvent } from "../../common/events/automation-bus";

/**
 * Outbound webhook delivery for the automation module.
 *
 * The pure helpers (`parseWebhookConfig`, `signPayload`, `buildWebhookPayload`)
 * are exported separately so they can be unit-tested without a Worker runtime.
 */

/** Backoff delays (ms) between retries; total attempts = RETRY_DELAYS.length + 1. */
const RETRY_DELAYS_MS = [500, 1500];
const MAX_ATTEMPTS = RETRY_DELAYS_MS.length + 1;
const USER_AGENT = "EdgeForm/1.0";

/** Parses the `forms.webhook_json` column, falling back to safe defaults. */
export function parseWebhookConfig(raw: string): WebhookConfig {
  try {
    return webhookConfigSchema.parse(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_WEBHOOK_CONFIG };
  }
}

/**
 * Computes the `sha256=<hex>` HMAC-SHA256 signature used in the
 * `X-EdgeForm-Signature` header. Pure and deterministic for a given
 * secret + body.
 */
export async function signPayload(secret: string, body: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(body));
  return Array.from(new Uint8Array(signature), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}

export interface WebhookAnswerEntry {
  label: string;
  value: unknown;
}

export interface WebhookPayload {
  event: WebhookEvent;
  form: { id: string; slug: string; title: string };
  submission: {
    id: string;
    submittedAt: number;
    respondentEmail: string | null;
    respondentName: string | null;
  };
  answers: Record<string, WebhookAnswerEntry>;
  timestamp: number;
}

/**
 * Builds the JSON payload POSTed to the owner's webhook endpoint. Answer
 * values are sent as-is (string | number | string[] | object | null) and each
 * entry carries the question label for easier consumption downstream.
 */
export function buildWebhookPayload(input: {
  event: SubmissionCreatedEvent;
  eventName?: WebhookEvent;
  fieldLabels: Record<string, string>;
  now: number;
}): WebhookPayload {
  const { event, fieldLabels, now } = input;
  const answers: Record<string, WebhookAnswerEntry> = {};
  for (const [fieldId, value] of Object.entries(event.answers)) {
    answers[fieldId] = { label: fieldLabels[fieldId] ?? fieldId, value };
  }
  return {
    event: input.eventName ?? "submission.created",
    form: { id: event.form.id, slug: event.form.slug, title: event.form.title },
    submission: {
      id: event.submissionId,
      submittedAt: event.submittedAt,
      respondentEmail: event.respondentEmail,
      respondentName: event.respondentName,
    },
    answers,
    timestamp: now,
  };
}

export interface WebhookAttemptResult {
  ok: boolean;
  statusCode: number | null;
  error: string | null;
  attempts: number;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * POSTs the body to the webhook URL with a bounded retry policy. A 2xx response
 * counts as delivered; anything else (or a network error/timeout) is retried.
 */
export async function postWebhookWithRetry(input: {
  url: string;
  body: string;
  headers: Record<string, string>;
  timeoutMs: number;
  /** Stable per delivery so receivers that dedupe ignore a repeated send. */
  idempotencyKey: string;
}): Promise<WebhookAttemptResult> {
  let attempts = 0;
  let lastStatus: number | null = null;
  let lastError: string | null = null;

  for (let index = 0; index < MAX_ATTEMPTS; index++) {
    attempts += 1;
    try {
      const response = await fetch(input.url, {
        method: "POST",
        headers: { ...input.headers, "Idempotency-Key": input.idempotencyKey },
        body: input.body,
        signal: AbortSignal.timeout(input.timeoutMs),
      });
      if (response.ok) {
        return { ok: true, statusCode: response.status, error: null, attempts };
      }
      lastStatus = response.status;
      lastError = `Webhook responded with ${response.status}`;
    } catch (error) {
      lastStatus = null;
      lastError =
        error instanceof Error ? error.message : "Webhook request failed";
    }

    if (index < MAX_ATTEMPTS - 1) {
      await delay(RETRY_DELAYS_MS[index] ?? 1500);
    }
  }

  return { ok: false, statusCode: lastStatus, error: lastError, attempts };
}

/** Assembles the request headers, including the HMAC signature when a secret is set. */
export async function buildWebhookHeaders(
  config: WebhookConfig,
  body: string
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "User-Agent": USER_AGENT,
  };
  const secret = config.secret.trim();
  if (secret) {
    headers["X-EdgeForm-Signature"] = `sha256=${await signPayload(secret, body)}`;
  }
  return headers;
}

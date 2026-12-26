import { ApiClientError } from "@/client/lib/api";
import type {
  ApiErrorPayload,
  EmailConfig,
  WebhookConfig,
} from "@/shared/types";

/**
 * Dedicated API client for the automation domain (outbound webhooks and email
 * notifications). Kept separate from `src/client/lib/api.ts` (owned by the
 * orchestrator) so this feature can add endpoints without touching it.
 */

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: "same-origin",
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
    ...init,
  });

  if (!res.ok) {
    let payload: ApiErrorPayload | null = null;
    try {
      payload = (await res.json()) as ApiErrorPayload;
    } catch {
      payload = null;
    }
    throw new ApiClientError(
      res.status,
      payload?.error?.code ?? "REQUEST_FAILED",
      payload?.error?.message ?? `Request failed with status ${res.status}`,
      payload?.error?.details
    );
  }

  return (await res.json()) as T;
}

export interface AutomationDelivery {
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

export interface WebhookTestResult {
  ok: boolean;
  statusCode: number | null;
  error: string | null;
  attempts: number;
}

export const automationApi = {
  get: (formId: string) =>
    request<{ webhook: WebhookConfig; email: EmailConfig }>(
      `/api/automation/${encodeURIComponent(formId)}`
    ),
  saveWebhook: (formId: string, config: WebhookConfig) =>
    request<{ webhook: WebhookConfig }>(
      `/api/automation/${encodeURIComponent(formId)}/webhook`,
      { method: "PUT", body: JSON.stringify(config) }
    ),
  saveEmail: (formId: string, config: EmailConfig) =>
    request<{ email: EmailConfig }>(
      `/api/automation/${encodeURIComponent(formId)}/email`,
      { method: "PUT", body: JSON.stringify(config) }
    ),
  deliveries: (formId: string) =>
    request<{ deliveries: AutomationDelivery[] }>(
      `/api/automation/${encodeURIComponent(formId)}/deliveries`
    ),
  retryDelivery: (formId: string, deliveryId: string) =>
    request<{ delivery: AutomationDelivery }>(
      `/api/automation/${encodeURIComponent(formId)}/deliveries/${encodeURIComponent(deliveryId)}/retry`,
      { method: "POST" }
    ),
  testWebhook: (formId: string) =>
    request<WebhookTestResult>(
      `/api/automation/${encodeURIComponent(formId)}/webhook/test`,
      { method: "POST" }
    ),
};

import { ApiClientError } from "@/client/lib/api";
import type { ApiErrorPayload } from "@/shared/types";
import type { AiConfig } from "@/shared/schemas/automation.schema";
import type {
  AiGeneratedForm,
  AiSummary,
  GenerateFormRequest,
  SummarizeRequest,
} from "@/shared/schemas/ai.schema";

/**
 * Dedicated API client for the AI domain. Kept separate from
 * `src/client/lib/api.ts` (owned by the orchestrator) so this feature can add
 * endpoints without touching the shared client.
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

export interface GenerateFormResult {
  draft: AiGeneratedForm;
  provider: string;
  model: string;
}

interface AiConfigResult {
  config: AiConfig;
  available: boolean;
}

export const aiApi = {
  generateForm: (formId: string, input: GenerateFormRequest) =>
    request<GenerateFormResult>(
      `/api/ai/${encodeURIComponent(formId)}/generate-form`,
      {
        method: "POST",
        body: JSON.stringify(input),
      }
    ),
  summarize: (formId: string, input: SummarizeRequest) =>
    request<{ summary: AiSummary }>(
      `/api/ai/${encodeURIComponent(formId)}/summarize`,
      {
        method: "POST",
        body: JSON.stringify(input),
      }
    ),
  getSummary: (formId: string) =>
    request<{ summary: AiSummary | null }>(
      `/api/ai/${encodeURIComponent(formId)}/summary`
    ),
  getConfig: (formId: string) =>
    request<AiConfigResult>(
      `/api/ai/${encodeURIComponent(formId)}/config`
    ),
  saveConfig: (formId: string, config: AiConfig) =>
    request<AiConfigResult>(
      `/api/ai/${encodeURIComponent(formId)}/config`,
      {
        method: "PUT",
        body: JSON.stringify(config),
      }
    ),
};

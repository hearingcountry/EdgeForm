import { ApiClientError } from "@/client/lib/api";
import type { ApiErrorPayload, FieldType } from "@/shared/types";

/**
 * Dedicated API client for the conditional logic domain. Kept separate from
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

export interface LogicFieldOption {
  id: string;
  label: string;
  type: FieldType;
}

export interface LogicEvaluationResult {
  visibleFieldIds: string[];
  requiredFieldIds: string[];
}

export const logicApi = {
  fieldOptions: (formId: string) =>
    request<{ options: LogicFieldOption[] }>(
      `/api/logic/fields/${encodeURIComponent(formId)}/options`
    ),
  evaluate: (formId: string, answers: Record<string, unknown>) =>
    request<LogicEvaluationResult>("/api/logic/evaluate", {
      method: "POST",
      body: JSON.stringify({ formId, answers }),
    }),
};

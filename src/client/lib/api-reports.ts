import { ApiClientError } from "@/client/lib/api";
import type { ApiErrorPayload } from "@/shared/types";
import type {
  AbuseReportReason,
  AbuseReportStatus,
} from "@/shared/schemas/report.schema";

/**
 * Dedicated API client for abuse reports (owner/admin review). Kept separate from
 * `src/client/lib/api.ts`, matching `api-automation.ts`.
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

export interface AbuseReport {
  id: string;
  reason: AbuseReportReason;
  details: string;
  status: AbuseReportStatus;
  createdAt: number;
  reviewedAt: number | null;
}

export const reportsApi = {
  list: (formId: string) =>
    request<{ reports: AbuseReport[] }>(
      `/api/forms/${encodeURIComponent(formId)}/reports`
    ),
  updateStatus: (formId: string, reportId: string, status: AbuseReportStatus) =>
    request<{ report: AbuseReport }>(
      `/api/forms/${encodeURIComponent(formId)}/reports/${encodeURIComponent(reportId)}`,
      { method: "PATCH", body: JSON.stringify({ status }) }
    ),
};

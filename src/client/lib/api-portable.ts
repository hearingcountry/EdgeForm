import { ApiClientError } from "@/client/lib/api";
import type { ApiErrorPayload, FormDetail } from "@/shared/types";

/**
 * Dedicated API client for the portable form domain (design export and template
 * import). Kept separate from `src/client/lib/api.ts` so this feature can add
 * endpoints without touching the shared client.
 */

export interface PortableDocument {
  format: "edgeform-form";
  version: number;
  form: { title: string };
}

export interface PortableTemplate {
  id: string;
  title: string;
  description: string;
  fieldCount: number;
}

export interface CompatibilityIssue {
  severity: "error" | "warning";
  code: string;
  path: string;
  message: string;
}

export interface CompatibilityReport {
  compatible: boolean;
  issues: CompatibilityIssue[];
}

export interface ImportResult {
  report: CompatibilityReport;
  form: FormDetail | null;
}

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

export const portableApi = {
  exportForm: (formId: string) =>
    request<PortableDocument>(
      `/api/portable/forms/${encodeURIComponent(formId)}/export`
    ),
  templates: () =>
    request<{ templates: PortableTemplate[] }>("/api/portable/templates"),
  template: (templateId: string) =>
    request<PortableDocument>(
      `/api/portable/templates/${encodeURIComponent(templateId)}`
    ),
  /**
   * A 422 means the document is incompatible, which is a verdict rather than a
   * failure: its body carries the report the owner needs to read.
   */
  importDocument: async (doc: unknown, dryRun: boolean): Promise<ImportResult> => {
    const res = await fetch(
      `/api/portable/import${dryRun ? "?dryRun=true" : ""}`,
      {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(doc),
      }
    );
    const payload = (await res.json().catch(() => null)) as
      | (Partial<ImportResult> & ApiErrorPayload)
      | null;
    if (res.status === 422 && payload?.report) return payload as ImportResult;
    if (!res.ok) {
      throw new ApiClientError(
        res.status,
        payload?.error?.code ?? "REQUEST_FAILED",
        payload?.error?.message ?? `Request failed with status ${res.status}`,
        payload?.error?.details
      );
    }
    return payload as ImportResult;
  },
};

import { ApiClientError } from "@/client/lib/api";
import type { ApiErrorPayload, UploadedFileAnswer } from "@/shared/types";

/**
 * Dedicated API client for respondent file uploads. Kept separate from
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

export interface CreateUploadInput {
  formId: string;
  fieldId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  /** Raw base64 payload without the `data:` URL prefix. */
  dataBase64: string;
}

export const uploadsApi = {
  create: (input: CreateUploadInput) =>
    request<{ upload: UploadedFileAnswer }>("/api/uploads", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  downloadUrl: (id: string) => `/api/uploads/${encodeURIComponent(id)}`,
};

/**
 * Reads a browser File as a bare base64 string (no `data:` prefix), which is
 * what the upload endpoint expects.
 */
export function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca berkas."));
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIndex = result.indexOf(",");
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.readAsDataURL(file);
  });
}

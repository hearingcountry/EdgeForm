import { ApiClientError } from "@/client/lib/api";
import type { ApiErrorPayload, DeleteAccountInput } from "@/shared/types";

/**
 * Dedicated API client for account management. Kept separate from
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

export const accountApi = {
  /** Permanently deletes the account and every form it owns. Owner only (or admin). */
  deleteAccount: (userId: string) => {
    const body: DeleteAccountInput = { confirm: "DELETE" };
    return request<{ ok: boolean }>(`/api/auth/users/${encodeURIComponent(userId)}`, {
      method: "DELETE",
      body: JSON.stringify(body),
    });
  },
};

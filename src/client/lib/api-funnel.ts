import { ApiClientError } from "@/client/lib/api";
import type { ApiErrorPayload } from "@/shared/types";
import type {
  FunnelAnalytics,
  FunnelEventType,
} from "@/shared/schemas/funnel.schema";

/**
 * Dedicated API client for the funnel domain. Kept separate from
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

export interface TrackEventOptions {
  /** Question the visitor is currently on (used for drop-off analysis). */
  fieldId?: string;
}

/**
 * Returns a stable, per-tab visitor key for a form, creating one on first use.
 * Stored in `sessionStorage` so a refresh keeps the same visitor but a new tab
 * counts as a new visitor.
 */
export function getFunnelVisitorKey(slug: string): string | null {
  if (typeof window === "undefined" || !window.sessionStorage) return null;
  const storageKey = `edgeform_vid_${slug}`;
  try {
    const existing = window.sessionStorage.getItem(storageKey);
    if (existing && existing.length >= 8) return existing;
    const suffix = Math.random().toString(36).slice(2, 10);
    const key = `${crypto.randomUUID()}-${suffix}`;
    window.sessionStorage.setItem(storageKey, key);
    return key;
  } catch {
    return null;
  }
}

export const funnelApi = {
  /** Records a funnel milestone. Best-effort: callers should ignore failures. */
  track: (
    slug: string,
    event: FunnelEventType,
    visitorKey: string,
    options: TrackEventOptions = {}
  ) =>
    request<{ ok: boolean }>(
      `/api/f/${encodeURIComponent(slug)}/events`,
      {
        method: "POST",
        body: JSON.stringify({
          event,
          visitorKey,
          fieldId: options.fieldId,
        }),
      }
    ),

  /**
   * Sends a milestone via `navigator.sendBeacon` so it survives page unload.
   * Returns false when the browser could not queue the request.
   */
  trackBeacon: (
    slug: string,
    event: FunnelEventType,
    visitorKey: string,
    options: TrackEventOptions = {}
  ): boolean => {
    if (typeof navigator === "undefined" || !navigator.sendBeacon) {
      return false;
    }
    const url = `/api/f/${encodeURIComponent(slug)}/events`;
    const payload = JSON.stringify({
      event,
      visitorKey,
      fieldId: options.fieldId,
    });
    try {
      const blob = new Blob([payload], { type: "application/json" });
      return navigator.sendBeacon(url, blob);
    } catch {
      return false;
    }
  },

  analytics: (formId: string) =>
    request<FunnelAnalytics>(
      `/api/forms/${encodeURIComponent(formId)}/funnel`
    ),
};

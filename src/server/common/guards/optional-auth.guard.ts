import type { Context, MiddlewareHandler } from "hono";
import { getCookie, deleteCookie } from "hono/cookie";
import { eq } from "drizzle-orm";
import type { AppEnv } from "../types/app-env";
import { sessions, users } from "../../database";
import { sha256Hex } from "../utils/crypto.util";

export const SESSION_COOKIE_NAME = "edgeform_session";
export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days
const SESSION_REFRESH_THRESHOLD_MS = SESSION_TTL_MS / 2;

export function runInBackground(c: Context<AppEnv>, promise: Promise<unknown>): void {
  try {
    c.executionCtx.waitUntil(promise);
  } catch {
    // In unit tests without a Workers ExecutionContext, avoid unhandled rejection
    promise.catch(() => {});
  }
}

export function isEmailAllowlisted(
  email: string,
  adminEmailsRaw: string | undefined
): boolean {
  if (!adminEmailsRaw) return false;
  const normalized = email.trim().toLowerCase();
  const allowlist = adminEmailsRaw
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  return allowlist.includes(normalized);
}

// Grants are evaluated on every request. Stored roles never override a revocation.
export function accessRole(email: string, env: AppEnv["Bindings"]) {
  if (isEmailAllowlisted(email, env.ADMIN_EMAILS)) return "admin";
  if (env.EDGEFORM_MODE === "hosted" && isEmailAllowlisted(email, env.CREATOR_EMAILS)) return "creator";
  return "respondent";
}

/**
 * OptionalAuthGuard — resolves the active session cookie into `c.get('user')`
 * without blocking anonymous requests.
 */
export function optionalAuthGuard(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    c.set("user", null);
    c.set("session", null);

    const rawToken = getCookie(c, SESSION_COOKIE_NAME);
    if (!rawToken) {
      await next();
      return;
    }

    const db = c.get("db");
    const sessionId = await sha256Hex(rawToken);
    const now = Date.now();

    const rows = await db
      .select({
        sessionId: sessions.id,
        expiresAt: sessions.expiresAt,
        user: users,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(eq(sessions.id, sessionId))
      .limit(1);

    const match = rows[0];
    if (!match || match.expiresAt <= now) {
      if (match) {
        runInBackground(
          c,
          db.delete(sessions).where(eq(sessions.id, sessionId))
        );
      }
      deleteCookie(c, SESSION_COOKIE_NAME, { path: "/" });
      await next();
      return;
    }

    // Re-evaluate admin role against current ADMIN_EMAILS env so allowlist updates take effect immediately
    const effectiveRole = accessRole(match.user.email, c.env);

    // Sliding session renewal when past halfway
    if (match.expiresAt - now < SESSION_REFRESH_THRESHOLD_MS) {
      const nextExpiry = now + SESSION_TTL_MS;
      runInBackground(
        c,
        db
          .update(sessions)
          .set({ expiresAt: nextExpiry })
          .where(eq(sessions.id, sessionId))
      );
      c.set("session", { id: sessionId, expiresAt: nextExpiry });
    } else {
      c.set("session", { id: sessionId, expiresAt: match.expiresAt });
    }

    c.set("user", {
      id: match.user.id,
      email: match.user.email,
      name: match.user.name,
      avatarUrl: match.user.avatarUrl,
      role: effectiveRole,
      createdAt: match.user.createdAt,
    });

    await next();
  };
}

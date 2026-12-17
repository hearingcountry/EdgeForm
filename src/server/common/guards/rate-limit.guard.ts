import type { MiddlewareHandler } from "hono";
import { lt, sql } from "drizzle-orm";
import type { AppEnv } from "../types/app-env";
import { rateLimits } from "../../database";
import { hashIpAddress } from "../utils/crypto.util";
import { TooManyRequestsException } from "../exceptions/http.exception";
import { runInBackground } from "./optional-auth.guard";

export interface RateLimitOptions {
  bucket: string;
  limit: number;
  windowMs: number;
}

/**
 * Free-tier compatible D1-backed RateLimitGuard.
 * Uses a single atomic UPSERT + RETURNING statement and prunes expired buckets in waitUntil.
 */
export function rateLimitGuard(
  options: RateLimitOptions
): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const db = c.get("db");
    const ip =
      c.req.header("CF-Connecting-IP") ??
      c.req.header("X-Forwarded-For")?.split(",")[0]?.trim() ??
      "127.0.0.1";
    const secret = c.env.APP_SECRET || "edgeform-default-rate-limit-salt";
    const ipHash = await hashIpAddress(ip, secret);
    const key = `${options.bucket}:${ipHash}`;
    const now = Date.now();
    const nextResetAt = now + options.windowMs;

    const result = await db
      .insert(rateLimits)
      .values({ key, count: 1, resetAt: nextResetAt })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          count: sql`CASE WHEN ${rateLimits.resetAt} <= ${now} THEN 1 ELSE ${rateLimits.count} + 1 END`,
          resetAt: sql`CASE WHEN ${rateLimits.resetAt} <= ${now} THEN ${nextResetAt} ELSE ${rateLimits.resetAt} END`,
        },
      })
      .returning({
        count: rateLimits.count,
        resetAt: rateLimits.resetAt,
      });

    const record = result[0];
    const remaining = Math.max(0, options.limit - (record?.count ?? 1));
    c.header("X-RateLimit-Limit", String(options.limit));
    c.header("X-RateLimit-Remaining", String(remaining));

    // Opportunistic cleanup of stale windows off the critical path
    if (now % 20 === 0) {
      runInBackground(
        c,
        db.delete(rateLimits).where(lt(rateLimits.resetAt, now))
      );
    }

    if (record && record.count > options.limit) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((record.resetAt - now) / 1000)
      );
      c.header("Retry-After", String(retryAfterSeconds));
      throw new TooManyRequestsException(
        `Too many submissions. Please wait ${retryAfterSeconds} seconds and try again.`,
        { retryAfterSeconds }
      );
    }

    await next();
  };
}

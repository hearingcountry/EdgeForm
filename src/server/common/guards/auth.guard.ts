import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../types/app-env";
import { UnauthorizedException } from "../exceptions/http.exception";

/**
 * AuthGuard — ensures an authenticated session exists.
 */
export function authGuard(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    if (!c.get("user")) {
      throw new UnauthorizedException("Please sign in to continue.");
    }
    await next();
  };
}

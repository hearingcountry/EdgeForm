import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../types/app-env";
import {
  ForbiddenException,
  UnauthorizedException,
} from "../exceptions/http.exception";

/**
 * AdminGuard — restricts dashboard & form builder endpoints to allowlisted admins.
 */
export function adminGuard(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const user = c.get("user");
    if (!user) {
      throw new UnauthorizedException("Please sign in to continue.");
    }
    if (user.role !== "admin") {
      throw new ForbiddenException(
        "Creator access is restricted to allowlisted admin emails. Contact the instance administrator."
      );
    }
    await next();
  };
}

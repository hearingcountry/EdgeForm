import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../types/app-env";
import {
  ForbiddenException,
  UnauthorizedException,
} from "../exceptions/http.exception";

/**
 * AdminGuard — restricts dashboard & form builder endpoints to allowlisted admins.
 */
export function adminGuard(allowCreators = false): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const user = c.get("user");
    if (!user) {
      throw new UnauthorizedException("Please sign in to continue.");
    }
    if (user.role !== "admin" && !(allowCreators && user.role === "creator")) {
      throw new ForbiddenException(
        "This action requires additional permissions. Contact the instance administrator."
      );
    }
    await next();
  };
}

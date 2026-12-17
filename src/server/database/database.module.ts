import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../common/types/app-env";
import { createDatabase } from "./index";

/**
 * NestJS-inspired DatabaseModule middleware.
 * Attaches a request-scoped Drizzle D1 instance to Hono context
 * (never stored in module-level mutable state).
 */
export const DatabaseModule = {
  middleware(): MiddlewareHandler<AppEnv> {
    return async (c, next) => {
      c.set("db", createDatabase(c.env.DB));
      await next();
    };
  },
};

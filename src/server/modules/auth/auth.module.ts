import type { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { createAuthController } from "./auth.controller";

export const AuthModule = {
  basePath: "/auth",
  register(): Hono<AppEnv> {
    return createAuthController();
  },
};

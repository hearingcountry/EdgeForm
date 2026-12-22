import type { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { createAiController } from "./ai.controller";

export const AiModule = {
  basePath: "/ai",
  register(): Hono<AppEnv> {
    return createAiController();
  },
};

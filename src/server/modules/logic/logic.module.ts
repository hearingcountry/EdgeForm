import type { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { createLogicController } from "./logic.controller";

export const LogicModule = {
  basePath: "/logic",
  register(): Hono<AppEnv> {
    return createLogicController();
  },
};

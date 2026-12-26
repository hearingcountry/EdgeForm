import type { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { createPilotController } from "./pilot.controller";

export const PilotModule = {
  basePath: "/admin/pilot-usage",
  register(): Hono<AppEnv> {
    return createPilotController();
  },
};

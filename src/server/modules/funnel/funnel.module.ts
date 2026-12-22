import type { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { createFunnelController } from "./funnel.controller";

export const FunnelModule = {
  basePath: "/forms/:id/funnel",
  register(): Hono<AppEnv> {
    return createFunnelController();
  },
};

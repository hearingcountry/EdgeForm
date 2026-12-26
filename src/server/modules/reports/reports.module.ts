import type { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { createReportsController } from "./reports.controller";

/** Mounted at the root because it serves both `/f/:slug/report` and `/forms/:id/reports`. */
export const ReportsModule = {
  basePath: "/",
  register(): Hono<AppEnv> {
    return createReportsController();
  },
};

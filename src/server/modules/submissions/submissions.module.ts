import type { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { createSubmissionsController } from "./submissions.controller";

export const SubmissionsModule = {
  basePath: "/forms/:id/submissions",
  register(): Hono<AppEnv> {
    return createSubmissionsController();
  },
};

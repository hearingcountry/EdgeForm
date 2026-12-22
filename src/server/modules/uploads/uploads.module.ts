import type { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { createUploadsController } from "./uploads.controller";

export const UploadsModule = {
  basePath: "/uploads",
  register(): Hono<AppEnv> {
    return createUploadsController();
  },
};

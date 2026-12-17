import type { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { createFormsController } from "./forms.controller";

export const FormsModule = {
  basePath: "/forms",
  register(): Hono<AppEnv> {
    return createFormsController();
  },
};

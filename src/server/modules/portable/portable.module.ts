import type { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { createPortableController } from "./portable.controller";

export const PortableModule = {
  basePath: "/portable",
  register(): Hono<AppEnv> {
    return createPortableController();
  },
};

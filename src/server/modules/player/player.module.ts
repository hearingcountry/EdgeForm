import type { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { createPlayerController } from "./player.controller";

export const PlayerModule = {
  basePath: "/f",
  register(): Hono<AppEnv> {
    return createPlayerController();
  },
};

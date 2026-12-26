import { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { adminGuard } from "../../common/guards/admin.guard";
import { PilotRepository } from "./pilot.repository";
import { PilotService } from "./pilot.service";

/** Operator-only usage counts for the hosted pilot. Creators and respondents get 403. */
export function createPilotController(): Hono<AppEnv> {
  const router = new Hono<AppEnv>();
  router.use("*", adminGuard());

  router.get("/", async (c) => {
    const usage = await new PilotService(new PilotRepository(c.get("db"))).getUsage();
    return c.json(usage);
  });

  return router;
}

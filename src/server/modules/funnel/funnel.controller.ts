import { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { adminGuard } from "../../common/guards/admin.guard";
import { FunnelRepository } from "./funnel.repository";
import { FunnelService } from "./funnel.service";

/**
 * Funnel analytics module. Mounted at `/forms/:id/funnel` so it sits alongside
 * the submissions endpoints on the Responses page.
 */
export function createFunnelController(): Hono<AppEnv> {
  const router = new Hono<AppEnv>();
  router.use("*", adminGuard(true));

  const getService = (c: { get: (k: "db") => AppEnv["Variables"]["db"] }) =>
    new FunnelService(new FunnelRepository(c.get("db")));

  router.get("/", async (c) => {
    const user = c.get("user")!;
    const formId = c.req.param("id")!;
    const analytics = await getService(c).getAnalytics(user.id, formId);
    return c.json(analytics);
  });

  return router;
}

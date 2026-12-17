import { Hono } from "hono";
import { sql } from "drizzle-orm";
import type { AppEnv } from "../../common/types/app-env";

export const HealthModule = {
  basePath: "/health",
  register(): Hono<AppEnv> {
    const router = new Hono<AppEnv>();

    router.get("/", async (c) => {
      const started = Date.now();
      await c.get("db").run(sql`SELECT 1`);
      return c.json({
        status: "ok",
        database: "connected",
        latencyMs: Date.now() - started,
      });
    });

    return router;
  },
};

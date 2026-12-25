import { Hono } from "hono";
import { sql } from "drizzle-orm";
import type { AppEnv } from "../../common/types/app-env";

export const HealthModule = {
  basePath: "/health",
  register(): Hono<AppEnv> {
    const router = new Hono<AppEnv>();

    router.get("/", async (c) => {
      const started = Date.now();
      try {
        await c.get("db").run(sql`SELECT f.ai_json, u.storage_key, d.id
          FROM forms f LEFT JOIN file_uploads u ON u.form_id = f.id
          LEFT JOIN automation_deliveries d ON d.form_id = f.id LIMIT 0`);
      } catch {
        return c.json({ status: "not_ready" }, 503);
      }
      if (c.env.ENVIRONMENT !== "development" &&
          (!c.env.ADMIN_EMAILS?.trim() || !c.env.GOOGLE_CLIENT_ID?.trim() || !c.env.GOOGLE_CLIENT_SECRET?.trim())) {
        return c.json({ status: "not_ready" }, 503);
      }
      return c.json({
        status: "ok",
        database: "connected",
        latencyMs: Date.now() - started,
      });
    });

    return router;
  },
};

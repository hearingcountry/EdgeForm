import { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { adminGuard } from "../../common/guards/admin.guard";
import { rateLimitGuard } from "../../common/guards/rate-limit.guard";
import { parseJsonBody } from "../../common/pipes/zod-validation.pipe";
import { aiConfigSchema } from "@/shared/schemas/automation.schema";
import {
  generateFormRequestSchema,
  summarizeRequestSchema,
} from "@/shared/schemas/ai.schema";
import { AiRepository } from "./ai.repository";
import { AiService } from "./ai.service";

/**
 * AI module. Exposes form generation from a natural-language brief and answer
 * summarization. All routes are admin-only and rate limited.
 */
export function createAiController(): Hono<AppEnv> {
  const router = new Hono<AppEnv>();
  router.use("*", adminGuard());
  router.use(
    "*",
    rateLimitGuard({ bucket: "ai", limit: 10, windowMs: 60_000 })
  );

  const getService = (c: {
    get: (k: "db") => AppEnv["Variables"]["db"];
    env: AppEnv["Bindings"];
  }) =>
    new AiService(new AiRepository(c.get("db")), {
      ai: c.env.AI,
      openAiApiKey: c.env.OPENAI_API_KEY,
      openAiBaseUrl: c.env.OPENAI_BASE_URL,
    });

  router.get("/:formId/config", async (c) => {
    const user = c.get("user")!;
    const result = await getService(c).getConfig(
      user.id,
      c.req.param("formId")
    );
    return c.json(result);
  });

  router.put("/:formId/config", async (c) => {
    const user = c.get("user")!;
    const body = await parseJsonBody(c, aiConfigSchema);
    const result = await getService(c).saveConfig(
      user.id,
      c.req.param("formId"),
      body
    );
    return c.json(result);
  });

  router.post("/:formId/generate-form", async (c) => {
    const user = c.get("user")!;
    const body = await parseJsonBody(c, generateFormRequestSchema);
    const result = await getService(c).generateForm(
      user.id,
      c.req.param("formId"),
      body
    );
    return c.json(result);
  });

  router.post("/:formId/summarize", async (c) => {
    const user = c.get("user")!;
    const body = await parseJsonBody(c, summarizeRequestSchema);
    const result = await getService(c).summarize(
      user.id,
      c.req.param("formId"),
      body
    );
    return c.json(result);
  });

  router.get("/:formId/summary", async (c) => {
    const user = c.get("user")!;
    const result = await getService(c).getSummary(
      user.id,
      c.req.param("formId")
    );
    return c.json(result);
  });

  return router;
}

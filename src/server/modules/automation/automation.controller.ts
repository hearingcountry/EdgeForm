import { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { adminGuard } from "../../common/guards/admin.guard";
import { parseJsonBody } from "../../common/pipes/zod-validation.pipe";
import {
  emailConfigSchema,
  webhookConfigSchema,
} from "@/shared/schemas/automation.schema";
import { AutomationRepository } from "./automation.repository";
import { AutomationService } from "./automation.service";

/**
 * Automation module — outbound webhooks and email notifications for a form.
 * All routes are admin-only and scoped to the calling owner's form.
 */
export function createAutomationController(): Hono<AppEnv> {
  const router = new Hono<AppEnv>();
  router.use("*", adminGuard());

  const getService = (c: { get: (k: "db") => AppEnv["Variables"]["db"]; env: AppEnv["Bindings"] }) =>
    new AutomationService(new AutomationRepository(c.get("db")), {
      resendApiKey: c.env.RESEND_API_KEY,
    });

  router.get("/:formId", async (c) => {
    const user = c.get("user")!;
    const config = await getService(c).getConfig(user.id, c.req.param("formId"));
    return c.json(config);
  });

  router.put("/:formId/webhook", async (c) => {
    const user = c.get("user")!;
    const body = await parseJsonBody(c, webhookConfigSchema);
    const webhook = await getService(c).saveWebhookConfig(
      user.id,
      c.req.param("formId"),
      body
    );
    return c.json({ webhook });
  });

  router.put("/:formId/email", async (c) => {
    const user = c.get("user")!;
    const body = await parseJsonBody(c, emailConfigSchema);
    const email = await getService(c).saveEmailConfig(
      user.id,
      c.req.param("formId"),
      body
    );
    return c.json({ email });
  });

  router.get("/:formId/deliveries", async (c) => {
    const user = c.get("user")!;
    const result = await getService(c).listDeliveries(
      user.id,
      c.req.param("formId")
    );
    return c.json(result);
  });

  router.post("/:formId/deliveries/:deliveryId/retry", async (c) => {
    const user = c.get("user")!;
    const result = await getService(c).retryDelivery(
      user.id,
      c.req.param("formId"),
      c.req.param("deliveryId")
    );
    return c.json(result);
  });

  router.post("/:formId/webhook/test", async (c) => {
    const user = c.get("user")!;
    const result = await getService(c).testWebhook(
      user.id,
      c.req.param("formId")
    );
    return c.json(result);
  });

  return router;
}

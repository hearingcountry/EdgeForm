import type { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { createDatabase } from "../../database";
import { onSubmissionCreated } from "../../common/events/automation-bus";
import { createAutomationController } from "./automation.controller";
import { AutomationRepository } from "./automation.repository";
import { AutomationService } from "./automation.service";

/**
 * Registers the outbound webhook and email handlers on the in-process event
 * bus. Idempotent so repeated module registration (tests, hot reload) does not
 * stack duplicate handlers.
 *
 * The bindings travel with the event, so this module never imports the
 * `cloudflare:workers` module (which only exists inside the Workers runtime).
 */
function registerAutomationHandlers(): void {
  if (handlersRegistered) return;
  handlersRegistered = true;

  onSubmissionCreated("webhook", async (event, context) => {
    const service = new AutomationService(
      new AutomationRepository(createDatabase(context.db as never)),
      { resendApiKey: context.resendApiKey }
    );
    await service.deliverWebhook(event);
  });

  onSubmissionCreated("email", async (event, context) => {
    const service = new AutomationService(
      new AutomationRepository(createDatabase(context.db as never)),
      { resendApiKey: context.resendApiKey }
    );
    await service.deliverEmailNotification(event);
  });
}

let handlersRegistered = false;

export const AutomationModule = {
  basePath: "/automation",
  register(): Hono<AppEnv> {
    registerAutomationHandlers();
    return createAutomationController();
  },
};

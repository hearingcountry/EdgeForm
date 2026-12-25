import { PILOT } from "@/shared/pilot";
import { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { rateLimitGuard } from "../../common/guards/rate-limit.guard";
import { runInBackground } from "../../common/guards/optional-auth.guard";
import { parseJsonBody } from "../../common/pipes/zod-validation.pipe";
import { dispatchSubmissionCreated } from "../../common/events/automation-bus";
import { FormsRepository } from "../forms/forms.repository";
import { SubmissionsRepository } from "../submissions/submissions.repository";
import { FunnelRepository } from "../funnel/funnel.repository";
import { FunnelService } from "../funnel/funnel.service";
import { PlayerService } from "./player.service";
import { submitFormSchema } from "@/shared/schemas/submission.schema";
import { funnelEventRequestSchema } from "@/shared/schemas/funnel.schema";

export function createPlayerController(): Hono<AppEnv> {
  const router = new Hono<AppEnv>();

  const getService = (c: { env: AppEnv["Bindings"]; get: (k: "db") => AppEnv["Variables"]["db"] }) => {
    const db = c.get("db");
    return new PlayerService(
      new FormsRepository(db),
      new SubmissionsRepository(db),
      c.env.EDGEFORM_MODE === "hosted" ? PILOT.responsesPerForm : undefined
    );
  };

  const getFunnelService = (c: {
    get: (k: "db") => AppEnv["Variables"]["db"];
  }) => new FunnelService(new FunnelRepository(c.get("db")));

  const getClientIp = (c: { req: { header: (name: string) => string | undefined } }) =>
    c.req.header("CF-Connecting-IP") ??
    c.req.header("X-Forwarded-For")?.split(",")[0]?.trim() ??
    "127.0.0.1";

  const appSecret = (c: { env: AppEnv["Bindings"] }) =>
    c.env.APP_SECRET || "edgeform-default-ip-salt";

  router.get("/:slug", async (c) => {
    const slug = c.req.param("slug");
    const result = await getService(c).getPublicForm({
      slug,
      currentUser: c.get("user"),
      clientIp: getClientIp(c),
      appSecret: appSecret(c),
    });

    // Record the "opened" milestone once per visitor without blocking the
    // response. `?vid=<random>` is generated client-side per browser tab.
    const visitorKey = c.req.query("vid");
    if (visitorKey && visitorKey.length >= 8) {
      runInBackground(
        c,
        getFunnelService(c).recordEvent({
          slug,
          event: "opened",
          visitorKey,
          clientIp: getClientIp(c),
          appSecret: appSecret(c),
        })
      );
    }

    return c.json(result);
  });

  router.post(
    "/:slug/events",
    rateLimitGuard({ bucket: "funnel", limit: 120, windowMs: 60_000 }),
    async (c) => {
      const slug = c.req.param("slug");
      const body = await parseJsonBody(c, funnelEventRequestSchema);

      // Fire-and-forget: telemetry must never fail the respondent's request.
      runInBackground(
        c,
        getFunnelService(c).recordEvent({
          slug,
          event: body.event,
          fieldId: body.fieldId ?? null,
          visitorKey: body.visitorKey,
          clientIp: getClientIp(c),
          appSecret: appSecret(c),
        })
      );

      return c.json({ ok: true }, 202);
    }
  );

  router.post(
    "/:slug/submit",
    rateLimitGuard({ bucket: "submit", limit: 30, windowMs: 60_000 }),
    async (c) => {
      const slug = c.req.param("slug");
      const body = await parseJsonBody(c, submitFormSchema);

      const result = await getService(c).submitPublicForm({
        slug,
        answers: body.answers,
        currentUser: c.get("user"),
        clientIp: getClientIp(c),
        appSecret: appSecret(c),
      });

      // Fan out automation (webhook + email) off the critical path so a slow
      // integration never delays the respondent's submit response.
      const { automationEvent, ...response } = result;
      const automationContext = {
        db: c.get("db"),
        resendApiKey: c.env.RESEND_API_KEY,
      };
      runInBackground(
        c,
        dispatchSubmissionCreated("webhook", automationEvent, automationContext)
      );
      runInBackground(
        c,
        dispatchSubmissionCreated("email", automationEvent, automationContext)
      );

      // Mark the funnel as completed for this visitor session.
      const visitorKey = c.req.query("vid");
      if (visitorKey && visitorKey.length >= 8) {
        runInBackground(
          c,
          getFunnelService(c).recordEvent({
            slug,
            event: "submitted",
            visitorKey,
            clientIp: getClientIp(c),
            appSecret: appSecret(c),
          })
        );
      }

      return c.json(response, 201);
    }
  );

  return router;
}

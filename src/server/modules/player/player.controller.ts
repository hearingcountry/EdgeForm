import { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { rateLimitGuard } from "../../common/guards/rate-limit.guard";
import { parseJsonBody } from "../../common/pipes/zod-validation.pipe";
import { FormsRepository } from "../forms/forms.repository";
import { SubmissionsRepository } from "../submissions/submissions.repository";
import { PlayerService } from "./player.service";
import { submitFormSchema } from "@/shared/schemas/submission.schema";

export function createPlayerController(): Hono<AppEnv> {
  const router = new Hono<AppEnv>();

  const getService = (c: { get: (k: "db") => AppEnv["Variables"]["db"] }) => {
    const db = c.get("db");
    return new PlayerService(
      new FormsRepository(db),
      new SubmissionsRepository(db)
    );
  };

  const getClientIp = (c: { req: { header: (name: string) => string | undefined } }) =>
    c.req.header("CF-Connecting-IP") ??
    c.req.header("X-Forwarded-For")?.split(",")[0]?.trim() ??
    "127.0.0.1";

  router.get("/:slug", async (c) => {
    const slug = c.req.param("slug");
    const result = await getService(c).getPublicForm({
      slug,
      currentUser: c.get("user"),
      clientIp: getClientIp(c),
      appSecret: c.env.APP_SECRET || "edgeform-default-ip-salt",
    });
    return c.json(result);
  });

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
        appSecret: c.env.APP_SECRET || "edgeform-default-ip-salt",
      });

      return c.json(result, 201);
    }
  );

  return router;
}

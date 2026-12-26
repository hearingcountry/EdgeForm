import { UploadsRepository } from "../uploads/uploads.repository";
import { runInBackground } from "../../common/guards/optional-auth.guard";
import { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import { adminGuard } from "../../common/guards/admin.guard";
import { FormsRepository } from "../forms/forms.repository";
import { FormsService } from "../forms/forms.service";
import { SubmissionsRepository } from "./submissions.repository";
import { SubmissionsService } from "./submissions.service";
import { submissionStatusSchema } from "@/shared/schemas/submission.schema";

export function createSubmissionsController(): Hono<AppEnv> {
  const router = new Hono<AppEnv>();
  router.use("*", adminGuard(true));

  const getService = (c: { get: (k: "db") => AppEnv["Variables"]["db"] }) => {
    const db = c.get("db");
    const formsRepo = new FormsRepository(db);
    const formsService = new FormsService(formsRepo);
    const submissionsRepo = new SubmissionsRepository(db);
    return new SubmissionsService(formsRepo, formsService, submissionsRepo);
  };

  router.get("/", async (c) => {
    const user = c.get("user")!;
    const formId = c.req.param("id")!;
    const page = Number(c.req.query("page") ?? "1") || 1;
    const limit = Number(c.req.query("limit") ?? "25") || 25;

    const result = await getService(c).listFormSubmissions(user.id, formId, {
      page,
      limit,
      search: c.req.query("search"),
      days: [7, 30].includes(Number(c.req.query("days"))) ? Number(c.req.query("days")) : undefined,
    });
    return c.json(result);
  });

  router.get("/analytics", async (c) => {
    const user = c.get("user")!;
    const formId = c.req.param("id")!;
    const result = await getService(c).getFormAnalytics(user.id, formId);
    return c.json(result);
  });

  router.get("/export", async (c) => {
    const user = c.get("user")!;
    const formId = c.req.param("id")!;
    const format = (c.req.query("format") || "csv").toLowerCase();

    if (format === "json") {
      const { filename, payload } = await getService(c).exportAsJson(
        user.id,
        formId
      );
      return new Response(JSON.stringify(payload, null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const { filename, content } = await getService(c).exportAsCsv(
      user.id,
      formId
    );
    return new Response(content, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  });

  router.patch("/:submissionId/status", async (c) => {
    const body = await c.req.json().catch(() => null);
    const parsed = submissionStatusSchema.safeParse(body);
    if (!parsed.success) return c.json({ error: "Invalid status" }, 400);
    await getService(c).updateStatus(c.get("user")!.id, c.req.param("id")!, c.req.param("submissionId")!, parsed.data);
    return c.json({ ok: true });
  });

  router.delete("/:submissionId", async (c) => {
    const user = c.get("user")!;
    const formId = c.req.param("id")!;
    const submissionId = c.req.param("submissionId")!;
    await getService(c).deleteSubmission(user.id, formId, submissionId);
    runInBackground(c, new UploadsRepository(c.get("db")).sweep(c.env.UPLOADS));
    return c.json({ ok: true });
  });

  return router;
}

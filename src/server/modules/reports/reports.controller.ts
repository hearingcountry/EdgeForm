import { Hono } from "hono";
import type { AppEnv } from "../../common/types/app-env";
import type { AbuseReportRow } from "../../database";
import { adminGuard } from "../../common/guards/admin.guard";
import { parseJsonBody } from "../../common/pipes/zod-validation.pipe";
import { ReportsRepository } from "./reports.repository";
import { ReportsService } from "./reports.service";
import {
  abuseReportRequestSchema,
  updateAbuseReportSchema,
} from "@/shared/schemas/report.schema";

/** Omits the hashed reporter IP: owners see the report, not who filed it. */
const toReportView = (r: AbuseReportRow) => ({
  id: r.id,
  reason: r.reason,
  details: r.details,
  status: r.status,
  createdAt: r.createdAt,
  reviewedAt: r.reviewedAt,
});

export function createReportsController(): Hono<AppEnv> {
  const router = new Hono<AppEnv>();

  const getService = (c: { get: (k: "db") => AppEnv["Variables"]["db"] }) =>
    new ReportsService(new ReportsRepository(c.get("db")));

  // Same client IP and salt as the player routes, so hashes line up.
  const getClientIp = (c: { req: { header: (name: string) => string | undefined } }) =>
    c.req.header("CF-Connecting-IP") ??
    c.req.header("X-Forwarded-For")?.split(",")[0]?.trim() ??
    "127.0.0.1";

  router.post("/f/:slug/report", async (c) => {
    const body = await parseJsonBody(c, abuseReportRequestSchema);
    await getService(c).submitReport({
      slug: c.req.param("slug"),
      reason: body.reason,
      details: body.details,
      clientIp: getClientIp(c),
      appSecret: c.env.APP_SECRET || "edgeform-default-ip-salt",
    });
    return c.json({ ok: true }, 202);
  });

  const owner = new Hono<AppEnv>();
  owner.use("*", adminGuard(true));

  owner.get("/", async (c) => {
    const reports = await getService(c).listReports(c.get("user")!, c.req.param("id")!);
    return c.json({ reports: reports.map(toReportView) });
  });

  owner.patch("/:reportId", async (c) => {
    const body = await parseJsonBody(c, updateAbuseReportSchema);
    const report = await getService(c).updateReport(
      c.get("user")!,
      c.req.param("id")!,
      c.req.param("reportId")!,
      body.status
    );
    return c.json({ report: toReportView(report) });
  });

  router.route("/forms/:id/reports", owner);
  return router;
}

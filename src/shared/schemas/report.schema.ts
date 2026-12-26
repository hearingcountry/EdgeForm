import { z } from "zod";

export const abuseReportReasonSchema = z.enum(["spam", "scam", "harassment", "illegal", "other"]);
export type AbuseReportReason = z.infer<typeof abuseReportReasonSchema>;

export const abuseReportStatusSchema = z.enum(["open", "reviewed", "dismissed"]);
export type AbuseReportStatus = z.infer<typeof abuseReportStatusSchema>;

/** Body of `POST /api/f/:slug/report`. */
export const abuseReportRequestSchema = z.object({
  reason: abuseReportReasonSchema,
  details: z.string().trim().max(1000).optional(),
});

/** Body of `PATCH /api/forms/:id/reports/:reportId`. */
export const updateAbuseReportSchema = z.object({
  status: abuseReportStatusSchema,
});

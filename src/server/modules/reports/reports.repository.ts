import { and, count, desc, eq, gte } from "drizzle-orm";
import type { AbuseReportRow, Database, FormRow } from "../../database";
import { abuseReports, forms } from "../../database";
import type { AbuseReportStatus } from "@/shared/schemas/report.schema";

/** Data access for abuse reports. Reports are append-only; only the status changes. */
export class ReportsRepository {
  constructor(private readonly db: Database) {}

  async findFormBySlug(slug: string): Promise<FormRow | null> {
    const rows = await this.db.select().from(forms).where(eq(forms.slug, slug)).limit(1);
    return rows[0] ?? null;
  }

  async findFormById(formId: string): Promise<FormRow | null> {
    const rows = await this.db.select().from(forms).where(eq(forms.id, formId)).limit(1);
    return rows[0] ?? null;
  }

  async countRecentByIp(formId: string, ipHash: string, since: number): Promise<number> {
    const rows = await this.db
      .select({ total: count() })
      .from(abuseReports)
      .where(and(
        eq(abuseReports.formId, formId),
        eq(abuseReports.reporterIpHash, ipHash),
        gte(abuseReports.createdAt, since)
      ));
    return rows[0]?.total ?? 0;
  }

  async insert(row: typeof abuseReports.$inferInsert): Promise<void> {
    await this.db.insert(abuseReports).values(row);
  }

  async listByForm(formId: string): Promise<AbuseReportRow[]> {
    return this.db
      .select()
      .from(abuseReports)
      .where(eq(abuseReports.formId, formId))
      .orderBy(desc(abuseReports.createdAt));
  }

  async updateStatus(
    formId: string,
    reportId: string,
    status: AbuseReportStatus,
    reviewedAt: number | null
  ): Promise<AbuseReportRow | null> {
    const rows = await this.db
      .update(abuseReports)
      .set({ status, reviewedAt })
      .where(and(eq(abuseReports.id, reportId), eq(abuseReports.formId, formId)))
      .returning();
    return rows[0] ?? null;
  }
}

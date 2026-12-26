import { count, sql } from "drizzle-orm";
import type { Database } from "../../database";
import { automationDeliveries, fileUploads, forms, submissions } from "../../database";

/**
 * Aggregate reads for the operator usage endpoint. Each method is one statement,
 * so the cost does not grow with the number of forms, owners or responses.
 */
export class PilotRepository {
  constructor(private readonly db: Database) {}

  async formTotals(): Promise<{ total: number; owners: number }> {
    const [row] = await this.db
      .select({ total: count(), owners: sql<number>`count(distinct ${forms.ownerId})` })
      .from(forms);
    return row!;
  }

  async responseTotal(): Promise<number> {
    const [row] = await this.db.select({ total: count() }).from(submissions);
    return row!.total;
  }

  /**
   * A deleted response unlinks its files (submission_id NULL) and sets created_at to 0
   * as a tombstone. The original time is lost, so pending deletions have no age.
   */
  async uploadTotals() {
    const unlinked = sql`${fileUploads.submissionId} is null`;
    const [row] = await this.db
      .select({
        count: count(),
        bytes: sql<number>`coalesce(sum(${fileUploads.sizeBytes}), 0)`,
        linkedCount: sql<number>`coalesce(sum(case when ${fileUploads.submissionId} is not null then 1 else 0 end), 0)`,
        linkedBytes: sql<number>`coalesce(sum(case when ${fileUploads.submissionId} is not null then ${fileUploads.sizeBytes} else 0 end), 0)`,
        pendingDeletions: sql<number>`coalesce(sum(case when ${unlinked} and ${fileUploads.createdAt} = 0 then 1 else 0 end), 0)`,
        unclaimedCount: sql<number>`coalesce(sum(case when ${unlinked} and ${fileUploads.createdAt} > 0 then 1 else 0 end), 0)`,
        oldestUnclaimedAt: sql<number | null>`min(case when ${unlinked} and ${fileUploads.createdAt} > 0 then ${fileUploads.createdAt} end)`,
      })
      .from(fileUploads);
    return row!;
  }

  async deliveryCounts(): Promise<Array<{ status: string; count: number }>> {
    return this.db
      .select({ status: automationDeliveries.status, count: count() })
      .from(automationDeliveries)
      .groupBy(automationDeliveries.status);
  }
}

import { and, desc, eq, sql } from "drizzle-orm";
import type { Database, SubmissionRow } from "../../database";
import { submissions } from "../../database";

export class SubmissionsRepository {
  constructor(private readonly db: Database) {}

  async listPaginated(
    formId: string,
    options: { limit: number; offset: number }
  ): Promise<{ rows: SubmissionRow[]; total: number }> {
    const [rows, countRows] = await Promise.all([
      this.db
        .select()
        .from(submissions)
        .where(eq(submissions.formId, formId))
        .orderBy(desc(submissions.submittedAt))
        .limit(options.limit)
        .offset(options.offset),
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(submissions)
        .where(eq(submissions.formId, formId)),
    ]);

    return {
      rows,
      total: Number(countRows[0]?.count ?? 0),
    };
  }

  async listAllByForm(formId: string): Promise<SubmissionRow[]> {
    return this.db
      .select()
      .from(submissions)
      .where(eq(submissions.formId, formId))
      .orderBy(desc(submissions.submittedAt));
  }

  async findByDedupeKey(
    formId: string,
    dedupeKey: string
  ): Promise<SubmissionRow | null> {
    const rows = await this.db
      .select()
      .from(submissions)
      .where(
        and(
          eq(submissions.formId, formId),
          eq(submissions.dedupeKey, dedupeKey)
        )
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async create(input: {
    id: string;
    formId: string;
    respondentUserId: string | null;
    respondentEmail: string | null;
    respondentName: string | null;
    dedupeKey: string | null;
    ipHash: string | null;
    answersJson: string;
    submittedAt: number;
  }): Promise<SubmissionRow> {
    const rows = await this.db.insert(submissions).values(input).returning();
    return rows[0]!;
  }

  async deleteById(formId: string, submissionId: string): Promise<boolean> {
    const deleted = await this.db
      .delete(submissions)
      .where(
        and(eq(submissions.id, submissionId), eq(submissions.formId, formId))
      )
      .returning({ id: submissions.id });
    return deleted.length > 0;
  }
}

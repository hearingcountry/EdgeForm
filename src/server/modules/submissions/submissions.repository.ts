import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import type { Database, SubmissionRow } from "../../database";
import { fileUploads, forms, submissions } from "../../database";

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
  }, uploads: Record<string, string>): Promise<void> {
    const ids = Object.values(uploads);
    if (!ids.length) {
      await this.db.insert(submissions).values(input);
      return;
    }

    // Bind a single JSON object so a large form stays below D1's parameter limit.
    const matches = and(
      eq(fileUploads.formId, input.formId),
      isNull(fileUploads.submissionId),
      gt(fileUploads.createdAt, input.submittedAt - 86_400_000),
      sql`exists (select 1 from json_each(${JSON.stringify(uploads)}) ref
        where ref.key = ${fileUploads.fieldId} and ref.value = ${fileUploads.id})`
    );
    // A failed claim violates NOT NULL and rolls back the batch. No other
    // submission can claim the same file between validation and linking.
    const count = this.db.select({ n: sql<number>`count(*)` }).from(fileUploads).where(matches);
    await this.db.batch([
      this.db.insert(submissions).values({
        ...input,
        answersJson: sql`case when (${count}) = ${ids.length} then ${input.answersJson} else null end`,
      }),
      this.db.update(fileUploads).set({ submissionId: input.id }).where(matches),
    ]);
  }

  async deleteById(formId: string, submissionId: string): Promise<boolean> {
    // A tombstone immediately denies reads and claims, even if R2 is offline.
    const [, deleted] = await this.db.batch([
      this.db.update(fileUploads).set({ createdAt: 0 })
        .where(and(eq(fileUploads.formId, formId), eq(fileUploads.submissionId, submissionId))),
      this.db.delete(submissions)
        .where(and(eq(submissions.id, submissionId), eq(submissions.formId, formId)))
        .returning({ id: submissions.id }),
      this.db.update(forms).set({ aiSummary: null, aiSummaryGeneratedAt: null }).where(eq(forms.id, formId)),
    ]);
    return deleted.length > 0;
  }
}

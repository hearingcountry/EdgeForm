import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import type { Database, SubmissionRow } from "../../database";
import { fileUploads, forms, submissions } from "../../database";

// shortcut: 500 rows per read is not measured against D1's result-size limit on remote D1, raise it or read in one query after that measurement.
const EXPORT_PAGE_SIZE = 500;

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
        // id breaks ties between equal timestamps so pages never repeat or skip a row.
        .orderBy(desc(submissions.submittedAt), desc(submissions.id))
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

  /** Reads every response in keyset pages, so each query stays bounded and the order is stable. */
  async listAllByForm(formId: string): Promise<SubmissionRow[]> {
    const rows: SubmissionRow[] = [];
    let cursor: { submittedAt: number; id: string } | null = null;
    for (;;) {
      const page: SubmissionRow[] = await this.db
        .select()
        .from(submissions)
        .where(and(
          eq(submissions.formId, formId),
          cursor ? sql`(${submissions.submittedAt}, ${submissions.id}) < (${cursor.submittedAt}, ${cursor.id})` : undefined
        ))
        .orderBy(desc(submissions.submittedAt), desc(submissions.id))
        .limit(EXPORT_PAGE_SIZE);
      rows.push(...page);
      const last = page[page.length - 1];
      if (page.length < EXPORT_PAGE_SIZE || !last) return rows;
      cursor = { submittedAt: last.submittedAt, id: last.id };
    }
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
  }, uploads: Record<string, string>, maxResponses?: number): Promise<void> {
    const ids = Object.values(uploads);
    // A full form makes submitted_at NULL, so the insert (and any upload claim in its batch) rolls back.
    const submittedAt = maxResponses === undefined
      ? input.submittedAt
      : sql<number>`case when (select count(*) from ${submissions} where ${submissions.formId} = ${input.formId}) < ${maxResponses} then ${input.submittedAt} else null end`;
    if (!ids.length) {
      await this.db.insert(submissions).values({ ...input, submittedAt });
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
        submittedAt,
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

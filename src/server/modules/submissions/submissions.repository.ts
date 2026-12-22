import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Database, SubmissionRow } from "../../database";
import { fileUploads, submissions } from "../../database";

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

  /**
   * Returns the ids from `uploadIds` that belong to `formId` and are not yet
   * linked to a submission. Used to reject forged/stale file references.
   */
  async findOwnedUnlinkedUploadIds(
    formId: string,
    uploadIds: string[]
  ): Promise<string[]> {
    if (uploadIds.length === 0) return [];
    const rows = await this.db
      .select({ id: fileUploads.id })
      .from(fileUploads)
      .where(
        and(
          eq(fileUploads.formId, formId),
          inArray(fileUploads.id, uploadIds),
          isNull(fileUploads.submissionId)
        )
      );
    return rows.map((row) => row.id);
  }

  /** Links previously uploaded files to their final submission. */
  async linkUploadsToSubmission(
    formId: string,
    submissionId: string,
    uploadIds: string[]
  ): Promise<void> {
    if (uploadIds.length === 0) return;
    await this.db
      .update(fileUploads)
      .set({ submissionId })
      .where(
        and(
          eq(fileUploads.formId, formId),
          inArray(fileUploads.id, uploadIds),
          isNull(fileUploads.submissionId)
        )
      );
  }
}

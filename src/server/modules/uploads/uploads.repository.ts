import { and, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import type {
  Database,
  FieldRow,
  FileUploadRow,
  FormRow,
} from "../../database";
import { fields, fileUploads, forms, submissions } from "../../database";

export const UPLOAD_OBJECT_PREFIX = "uploads/";

/**
 * Data access for respondent file uploads. Only needs read access to `forms`
 * and `fields` (to validate accept/size) plus full access to `file_uploads`.
 */
export class UploadsRepository {
  constructor(private readonly db: Database) {}

  async findFormById(formId: string): Promise<FormRow | null> {
    const rows = await this.db
      .select()
      .from(forms)
      .where(eq(forms.id, formId))
      .limit(1);
    return rows[0] ?? null;
  }

  async findFormBySlug(slug: string): Promise<FormRow | null> {
    const rows = await this.db
      .select()
      .from(forms)
      .where(eq(forms.slug, slug))
      .limit(1);
    return rows[0] ?? null;
  }

  async findFieldById(fieldId: string): Promise<FieldRow | null> {
    const rows = await this.db
      .select()
      .from(fields)
      .where(eq(fields.id, fieldId))
      .limit(1);
    return rows[0] ?? null;
  }

  /**
   * With limits, a full form makes created_at NULL, so the insert fails and nothing is stored.
   * The check and the insert are one statement, so concurrent uploads cannot overshoot.
   */
  async create(input: {
    id: string;
    formId: string;
    fieldId: string;
    fileName: string;
    contentType: string;
    sizeBytes: number;
    storageKey: string;
    createdAt: number;
  }, limits?: { maxBytes: number; maxResponses: number }): Promise<FileUploadRow> {
    const createdAt = limits === undefined
      ? input.createdAt
      : sql<number>`case when (select coalesce(sum(${fileUploads.sizeBytes}), 0) from ${fileUploads} where ${fileUploads.formId} = ${input.formId}) + ${input.sizeBytes} <= ${limits.maxBytes} and (select count(*) from ${submissions} where ${submissions.formId} = ${input.formId}) < ${limits.maxResponses} then ${input.createdAt} else null end`;
    const rows = await this.db.insert(fileUploads).values({ ...input, createdAt }).returning();
    return rows[0]!;
  }

  async findById(id: string): Promise<FileUploadRow | null> {
    const rows = await this.db
      .select()
      .from(fileUploads)
      .where(eq(fileUploads.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  /** Expired uploads cannot be claimed by a new submission. Retry R2 first. */
  async sweep(bucket?: R2Bucket, now = Date.now()): Promise<void> {
    const expired = and(isNull(fileUploads.submissionId), lte(fileUploads.createdAt, now - 86_400_000));
    const rows = await this.db.select({
      id: fileUploads.id,
      key: sql<string>`case when storage_key like 'uploads/%' then storage_key else '' end`,
    }).from(fileUploads)
      .where(bucket ? expired : and(expired, sql`storage_key not like 'uploads/%'`))
      .orderBy(fileUploads.createdAt).limit(20);
    const objects = rows.filter(({ key }) => key.startsWith(UPLOAD_OBJECT_PREFIX));
    if (bucket && objects.length) await bucket.delete(objects.map(({ key }) => key));
    const ids = rows.map(({ id }) => id);
    if (ids.length) await this.db.delete(fileUploads).where(and(expired, inArray(fileUploads.id, ids)));
  }
}

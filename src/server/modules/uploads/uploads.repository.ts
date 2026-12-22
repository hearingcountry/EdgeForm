import { and, eq, inArray, isNull } from "drizzle-orm";
import type {
  Database,
  FieldRow,
  FileUploadRow,
  FormRow,
} from "../../database";
import { fields, fileUploads, forms } from "../../database";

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

  async create(input: {
    id: string;
    formId: string;
    fieldId: string;
    fileName: string;
    contentType: string;
    sizeBytes: number;
    storageKey: string;
    createdAt: number;
  }): Promise<FileUploadRow> {
    const rows = await this.db.insert(fileUploads).values(input).returning();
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

  /**
   * Links a batch of already-uploaded files to their final submission. Only
   * rows that are still unlinked for this form are touched, so a replayed
   * submission cannot steal another respondent's upload.
   */
  async linkToSubmission(input: {
    formId: string;
    submissionId: string;
    uploadIds: string[];
  }): Promise<void> {
    if (input.uploadIds.length === 0) return;
    await this.db
      .update(fileUploads)
      .set({ submissionId: input.submissionId })
      .where(
        and(
          eq(fileUploads.formId, input.formId),
          inArray(fileUploads.id, input.uploadIds),
          isNull(fileUploads.submissionId)
        )
      );
  }
}

import { and, asc, desc, eq, inArray, isNotNull, like, sql } from "drizzle-orm";
import type { Database, FieldRow, FormRow } from "../../database";
import { automationDeliveries, fields, fileUploads, forms, submissions } from "../../database";
import { UPLOAD_OBJECT_PREFIX } from "../uploads/uploads.repository";
import type { FormField, FormSettings, FormTheme } from "@/shared/schemas/form.schema";

export interface FormCounts {
  fieldCount: number;
  submissionCount: number;
}

export class FormsRepository {
  constructor(private readonly db: Database) {}

  async searchResponses(ownerId: string, input: string) {
    const term = input.trim().slice(0, 200).toLowerCase();
    if (term.length < 2) return [];
    return this.db.select({
      id: submissions.id,
      formId: forms.id,
      title: forms.title,
      respondentName: submissions.respondentName,
      respondentEmail: submissions.respondentEmail,
      submittedAt: submissions.submittedAt,
    }).from(submissions).innerJoin(forms, eq(submissions.formId, forms.id))
      .where(and(eq(forms.ownerId, ownerId), sql`(instr(lower(coalesce(${submissions.respondentEmail}, '')), ${term}) > 0 or instr(lower(coalesce(${submissions.respondentName}, '')), ${term}) > 0 or exists (select 1 from json_each(case when json_valid(${submissions.answersJson}) then ${submissions.answersJson} else '{}' end) answer where instr(lower(coalesce(json_extract(answer.value, '$.value'), '')), ${term}) > 0))`))
      .orderBy(desc(submissions.submittedAt), desc(submissions.id)).limit(25);
  }

  async failedDeliveries(ownerId: string) {
    return this.db.select({ formId: forms.id, title: forms.title, count: sql<number>`count(*)` })
      .from(automationDeliveries).innerJoin(forms, eq(automationDeliveries.formId, forms.id))
      .where(and(eq(forms.ownerId, ownerId), eq(automationDeliveries.status, "failed"), isNotNull(automationDeliveries.submissionId), sql`${automationDeliveries.event} != 'webhook.test'`))
      .groupBy(forms.id, forms.title).limit(10);
  }

  async recentSubmissions(ownerId: string) {
    return this.db.select({ id: submissions.id, formId: forms.id, title: forms.title, submittedAt: submissions.submittedAt })
      .from(submissions).innerJoin(forms, eq(submissions.formId, forms.id))
      .where(eq(forms.ownerId, ownerId))
      .orderBy(desc(submissions.submittedAt), desc(submissions.id)).limit(5);
  }

  async dailySubmissions(ownerId: string, since: number) {
    return this.db.select({
      day: sql<string>`date(${submissions.submittedAt} / 1000, 'unixepoch')`,
      count: sql<number>`count(*)`,
    }).from(submissions)
      .innerJoin(forms, eq(submissions.formId, forms.id))
      .where(and(eq(forms.ownerId, ownerId), sql`${submissions.submittedAt} >= ${since}`))
      .groupBy(sql`date(${submissions.submittedAt} / 1000, 'unixepoch')`);
  }

  async countByOwner(ownerId: string) {
    const [row] = await this.db.select({ n: sql<number>`count(*)` }).from(forms).where(eq(forms.ownerId, ownerId));
    return Number(row?.n ?? 0);
  }

  async listByOwner(ownerId: string): Promise<Array<FormRow & FormCounts>> {
    const formRows = await this.db
      .select()
      .from(forms)
      .where(eq(forms.ownerId, ownerId))
      .orderBy(desc(forms.updatedAt));

    if (formRows.length === 0) return [];

    const formIds = this.db.select({ id: forms.id }).from(forms).where(eq(forms.ownerId, ownerId));

    const [fieldCountRows, submissionCountRows] = await Promise.all([
      this.db
        .select({
          formId: fields.formId,
          count: sql<number>`count(*)`,
        })
        .from(fields)
        .where(and(inArray(fields.formId, formIds), eq(fields.isArchived, 0)))
        .groupBy(fields.formId),
      this.db
        .select({
          formId: submissions.formId,
          count: sql<number>`count(*)`,
        })
        .from(submissions)
        .where(inArray(submissions.formId, formIds))
        .groupBy(submissions.formId),
    ]);

    const fieldCountMap = new Map(
      fieldCountRows.map((r) => [r.formId, Number(r.count)])
    );
    const submissionCountMap = new Map(
      submissionCountRows.map((r) => [r.formId, Number(r.count)])
    );

    return formRows.map((row) => ({
      ...row,
      fieldCount: fieldCountMap.get(row.id) ?? 0,
      submissionCount: submissionCountMap.get(row.id) ?? 0,
    }));
  }

  async findById(id: string): Promise<FormRow | null> {
    const rows = await this.db
      .select()
      .from(forms)
      .where(eq(forms.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  async findBySlug(slug: string): Promise<FormRow | null> {
    const rows = await this.db
      .select()
      .from(forms)
      .where(eq(forms.slug, slug))
      .limit(1);
    return rows[0] ?? null;
  }

  async slugExists(slug: string, excludeFormId?: string): Promise<boolean> {
    const existing = await this.findBySlug(slug);
    if (!existing) return false;
    return excludeFormId ? existing.id !== excludeFormId : true;
  }

  async getActiveFields(formId: string): Promise<FieldRow[]> {
    return this.db
      .select()
      .from(fields)
      .where(and(eq(fields.formId, formId), eq(fields.isArchived, 0)))
      .orderBy(asc(fields.position));
  }

  async getAllFields(formId: string): Promise<FieldRow[]> {
    return this.db
      .select()
      .from(fields)
      .where(eq(fields.formId, formId))
      .orderBy(asc(fields.position));
  }

  async countSubmissions(formId: string): Promise<number> {
    const rows = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(submissions)
      .where(eq(submissions.formId, formId));
    return Number(rows[0]?.count ?? 0);
  }

  async createWithFields(
    formInput: {
      id: string;
      ownerId: string;
      slug: string;
      title: string;
      description: string;
      layoutMode: "conversational" | "classic";
      theme: FormTheme;
      settings: FormSettings;
      requireGoogleLogin: boolean;
      status: "draft" | "published" | "closed";
      closesAt: number | null;
      now: number;
      /** Owner quota. A full quota makes created_at NULL, aborting the whole batch atomically. */
      maxForms?: number;
    },
    initialFields: Array<Omit<FormField, "position">>
  ): Promise<void> {
    const createdAt = formInput.maxForms === undefined
      ? formInput.now
      : sql<number>`case when (select count(*) from ${forms} where ${forms.ownerId} = ${formInput.ownerId}) < ${formInput.maxForms} then ${formInput.now} else null end`;
    const insertFormStmt = this.db.insert(forms).values({
      id: formInput.id,
      ownerId: formInput.ownerId,
      slug: formInput.slug,
      title: formInput.title,
      description: formInput.description,
      layoutMode: formInput.layoutMode,
      themeJson: JSON.stringify(formInput.theme),
      settingsJson: JSON.stringify(formInput.settings),
      requireGoogleLogin: formInput.requireGoogleLogin ? 1 : 0,
      status: formInput.status,
      closesAt: formInput.closesAt,
      createdAt,
      updatedAt: formInput.now,
    });

    if (initialFields.length === 0) {
      await insertFormStmt;
      return;
    }

    const rows = initialFields.map((field, index) => ({
      id: field.id,
      formId: formInput.id,
      position: index,
      type: field.type,
      label: field.label,
      description: field.description,
      placeholder: field.placeholder,
      optionsJson: JSON.stringify(field.options ?? {}),
      validationJson: JSON.stringify(field.validation ?? { format: "none" }),
      logicJson: JSON.stringify(field.logic ?? { action: "show", conditions: [] }),
      pipeFrom: field.pipeFrom ?? null,
      isRequired: field.isRequired ? 1 : 0,
      isArchived: 0,
    }));
    // Six rows of 14 parameters fit below D1's 100-parameter limit.
    const chunks = Array.from({ length: Math.ceil(rows.length / 6) }, (_, i) =>
      this.db.insert(fields).values(rows.slice(i * 6, i * 6 + 6))
    );
    await this.db.batch([insertFormStmt, ...chunks]);
  }

  async updateForm(
    id: string,
    patch: Partial<typeof forms.$inferInsert>
  ): Promise<FormRow | null> {
    const rows = await this.db
      .update(forms)
      .set({ ...patch, updatedAt: Date.now() })
      .where(eq(forms.id, id))
      .returning();
    return rows[0] ?? null;
  }

  async deleteForm(id: string): Promise<string[]> {
    // Capture object keys in the same batch as the delete that cascades to uploads.
    const [objects] = await this.db.batch([
      this.db
        .select({ key: fileUploads.storageKey })
        .from(fileUploads)
        .where(and(
          eq(fileUploads.formId, id),
          like(fileUploads.storageKey, `${UPLOAD_OBJECT_PREFIX}%`)
        )),
      this.db.delete(forms).where(eq(forms.id, id)),
    ]);
    return objects.map(({ key }) => key);
  }

  /**
   * Atomically upserts/reorders fields via D1 batch() while preserving stable field IDs.
   * Removed fields are soft-archived when the form already has submissions so historical
   * responses retain full schema fidelity, or hard-deleted if submissionCount === 0.
   */
  async replaceFieldsAtomic(
    formId: string,
    nextFields: Array<Omit<FormField, "position">>,
    existingFields: FieldRow[],
    preserveHistory: boolean,
    change?: { patch: Partial<typeof forms.$inferInsert>; expected: number }
  ): Promise<void> {
    const existingById = new Map(existingFields.map((f) => [f.id, f]));
    const incomingIds = new Set(nextFields.map((f) => f.id));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const statements: any[] = [];

    for (const existing of existingFields) {
      if (!incomingIds.has(existing.id) && existing.isArchived === 0) {
        if (preserveHistory) {
          statements.push(
            this.db
              .update(fields)
              .set({ isArchived: 1, position: 9999 })
              .where(and(eq(fields.id, existing.id), eq(fields.formId, formId)))
          );
        } else {
          statements.push(
            this.db
              .delete(fields)
              .where(and(eq(fields.id, existing.id), eq(fields.formId, formId)))
          );
        }
      }
    }

    nextFields.forEach((field, index) => {
      const payload = {
        position: index,
        type: field.type,
        label: field.label,
        description: field.description ?? "",
        placeholder: field.placeholder ?? "",
        optionsJson: JSON.stringify(field.options ?? {}),
        validationJson: JSON.stringify(field.validation ?? { format: "none" }),
        logicJson: JSON.stringify(field.logic ?? { action: "show", conditions: [] }),
        pipeFrom: field.pipeFrom ?? null,
        isRequired: field.isRequired ? 1 : 0,
        isArchived: 0,
      };

      if (existingById.has(field.id)) {
        statements.push(
          this.db
            .update(fields)
            .set(payload)
            .where(and(eq(fields.id, field.id), eq(fields.formId, formId)))
        );
      } else {
        statements.push(
          this.db.insert(fields).values({
            id: field.id,
            formId,
            ...payload,
          })
        );
      }
    });

    // A stale revision must abort the entire D1 batch, including field writes.
    // updated_at is NOT NULL, so a failed compare rolls back every statement.
    const updatedAt = change
      ? sql`case when ${forms.updatedAt} = ${change.expected} then max(${forms.updatedAt} + 1, ${Date.now()}) else null end`
      : sql`max(${forms.updatedAt} + 1, ${Date.now()})`;
    statements.unshift(
      this.db
        .update(forms)
        .set({ ...change?.patch, updatedAt })
        .where(eq(forms.id, formId))
    );

    if (statements.length === 1) {
      await statements[0];
      return;
    }

    await this.db.batch(statements as [typeof statements[0], ...typeof statements]);
  }
}

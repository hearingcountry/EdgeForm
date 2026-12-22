import { and, asc, eq } from "drizzle-orm";
import type { Database, FieldRow, FormRow } from "../../database";
import { fields, forms } from "../../database";

/**
 * Read-only data access for the conditional logic module. Logic never mutates
 * forms or fields: it only needs the form row (for settings/ownership) and the
 * ordered list of active questions.
 */
export class LogicRepository {
  constructor(private readonly db: Database) {}

  async findFormById(formId: string): Promise<FormRow | null> {
    const rows = await this.db
      .select()
      .from(forms)
      .where(eq(forms.id, formId))
      .limit(1);
    return rows[0] ?? null;
  }

  async getActiveFields(formId: string): Promise<FieldRow[]> {
    return this.db
      .select()
      .from(fields)
      .where(and(eq(fields.formId, formId), eq(fields.isArchived, 0)))
      .orderBy(asc(fields.position));
  }
}

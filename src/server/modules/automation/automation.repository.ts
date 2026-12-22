import { and, desc, eq } from "drizzle-orm";
import type { AutomationDeliveryRow, Database, FormRow } from "../../database";
import { automationDeliveries, fields, forms } from "../../database";

/**
 * Data access for the automation module. Reads/writes only the JSON config
 * columns on `forms` and the `automation_deliveries` log table.
 */
export class AutomationRepository {
  constructor(private readonly db: Database) {}

  async findFormById(formId: string): Promise<FormRow | null> {
    const rows = await this.db
      .select()
      .from(forms)
      .where(eq(forms.id, formId))
      .limit(1);
    return rows[0] ?? null;
  }

  async updateWebhookConfig(formId: string, json: string): Promise<void> {
    await this.db
      .update(forms)
      .set({ webhookJson: json, updatedAt: Date.now() })
      .where(eq(forms.id, formId));
  }

  async updateEmailConfig(formId: string, json: string): Promise<void> {
    await this.db
      .update(forms)
      .set({ emailJson: json, updatedAt: Date.now() })
      .where(eq(forms.id, formId));
  }

  /** Field id → label map used to enrich webhook/email payloads. */
  async getFieldLabels(formId: string): Promise<Record<string, string>> {
    const rows = await this.db
      .select({ id: fields.id, label: fields.label })
      .from(fields)
      .where(and(eq(fields.formId, formId), eq(fields.isArchived, 0)));
    return Object.fromEntries(rows.map((row) => [row.id, row.label]));
  }

  async listDeliveries(
    formId: string,
    limit: number
  ): Promise<AutomationDeliveryRow[]> {
    return this.db
      .select()
      .from(automationDeliveries)
      .where(eq(automationDeliveries.formId, formId))
      .orderBy(desc(automationDeliveries.createdAt))
      .limit(limit);
  }

  async recordDelivery(input: {
    id: string;
    formId: string;
    submissionId: string | null;
    channel: "webhook" | "email";
    event: string;
    target: string;
    status: "pending" | "delivered" | "failed";
    statusCode: number | null;
    error: string | null;
    attempts: number;
    createdAt: number;
    deliveredAt: number | null;
  }): Promise<void> {
    await this.db.insert(automationDeliveries).values(input);
  }
}

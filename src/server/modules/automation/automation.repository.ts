import { and, asc, desc, eq, inArray, lt, sql } from "drizzle-orm";
import type {
  AutomationDeliveryRow,
  Database,
  FormRow,
  SubmissionRow,
} from "../../database";
import {
  automationDeliveries,
  fields,
  forms,
  submissions,
} from "../../database";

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

  async findDelivery(
    formId: string,
    deliveryId: string
  ): Promise<AutomationDeliveryRow | null> {
    const rows = await this.db
      .select()
      .from(automationDeliveries)
      .where(
        and(
          eq(automationDeliveries.id, deliveryId),
          eq(automationDeliveries.formId, formId)
        )
      )
      .limit(1);
    return rows[0] ?? null;
  }

  /** Deliveries left `pending` by a stopped Worker or a timed-out request. */
  async listStalePendingDeliveries(
    formId: string,
    createdBefore: number,
    limit: number
  ): Promise<AutomationDeliveryRow[]> {
    return this.db
      .select()
      .from(automationDeliveries)
      .where(
        and(
          eq(automationDeliveries.formId, formId),
          eq(automationDeliveries.status, "pending"),
          lt(automationDeliveries.createdAt, createdBefore)
        )
      )
      .orderBy(asc(automationDeliveries.createdAt))
      .limit(limit);
  }

  /**
   * Claims a stale pending delivery for one request. The conditional UPDATE is
   * atomic, so concurrent reconciles see at most one winner. Returns false when
   * another request already claimed it.
   */
  async claimStaleDelivery(
    formId: string,
    deliveryId: string,
    createdBefore: number,
    now: number
  ): Promise<boolean> {
    const rows = await this.db
      .update(automationDeliveries)
      .set({ createdAt: now, attempts: sql`${automationDeliveries.attempts} + 1` })
      .where(
        and(
          eq(automationDeliveries.id, deliveryId),
          eq(automationDeliveries.formId, formId),
          eq(automationDeliveries.status, "pending"),
          lt(automationDeliveries.createdAt, createdBefore)
        )
      )
      .returning({ id: automationDeliveries.id });
    return rows.length === 1;
  }

  /** Moves a failed delivery back to pending. Returns false when another request already claimed it. */
  async markDeliveryRetrying(formId: string, deliveryId: string): Promise<boolean> {
    const rows = await this.db
      .update(automationDeliveries)
      .set({ status: "pending", error: null })
      .where(
        and(
          eq(automationDeliveries.id, deliveryId),
          eq(automationDeliveries.formId, formId),
          eq(automationDeliveries.status, "failed")
        )
      )
      .returning({ id: automationDeliveries.id });
    return rows.length === 1;
  }

  async updateDelivery(
    deliveryId: string,
    patch: Partial<
      Pick<
        AutomationDeliveryRow,
        "status" | "statusCode" | "error" | "attempts" | "deliveredAt" | "target"
      >
    >
  ): Promise<void> {
    await this.db
      .update(automationDeliveries)
      .set(patch)
      .where(eq(automationDeliveries.id, deliveryId));
  }

  /** Batched lookup used to rebuild the payload of a redelivered submission. */
  async findSubmissions(ids: string[]): Promise<SubmissionRow[]> {
    if (ids.length === 0) return [];
    return this.db
      .select()
      .from(submissions)
      .where(inArray(submissions.id, ids));
  }
}

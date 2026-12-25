import { and, asc, count, desc, eq, isNull } from "drizzle-orm";
import type { Database, FieldRow, FormRow, FunnelEventRow } from "../../database";
import { fields, forms, funnelEvents, submissions } from "../../database";
import type { FunnelEventType } from "@/shared/schemas/funnel.schema";

/**
 * Data access for funnel telemetry. Funnel events are append-only: the service
 * dedupes per session before inserting and this repository only reads/writes the
 * `funnel_events` table plus the form/field rows needed for ownership + labels.
 */
export class FunnelRepository {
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

  async getActiveFields(formId: string): Promise<FieldRow[]> {
    return this.db
      .select()
      .from(fields)
      .where(and(eq(fields.formId, formId), eq(fields.isArchived, 0)))
      .orderBy(asc(fields.position));
  }

  async listEvents(formId: string): Promise<FunnelEventRow[]> {
    return this.db
      .select()
      .from(funnelEvents)
      .where(eq(funnelEvents.formId, formId))
      .orderBy(desc(funnelEvents.createdAt));
  }

  /** Stored responses for the form, used to reconcile funnel completions. */
  async countSubmissions(formId: string): Promise<number> {
    const rows = await this.db
      .select({ total: count() })
      .from(submissions)
      .where(eq(submissions.formId, formId));
    return rows[0]?.total ?? 0;
  }

  /**
   * True when this session already recorded the given milestone. When
   * `fieldId` is provided the check is scoped to that question so
   * `started`/`abandoned` dedupe per question, while `null` means "once per
   * session" (used for `opened`/`submitted`).
   */
  async hasSessionEvent(
    formId: string,
    sessionKey: string,
    event: FunnelEventType,
    fieldId: string | null
  ): Promise<boolean> {
    const rows = await this.db
      .select({ id: funnelEvents.id })
      .from(funnelEvents)
      .where(
        and(
          eq(funnelEvents.formId, formId),
          eq(funnelEvents.sessionKey, sessionKey),
          eq(funnelEvents.event, event),
          fieldId === null
            ? isNull(funnelEvents.fieldId)
            : eq(funnelEvents.fieldId, fieldId)
        )
      )
      .limit(1);
    return rows.length > 0;
  }

  async insertEvent(input: {
    id: string;
    formId: string;
    sessionKey: string;
    event: FunnelEventType;
    fieldId: string | null;
    ipHash: string | null;
    createdAt: number;
  }): Promise<void> {
    await this.db.insert(funnelEvents).values(input);
  }
}

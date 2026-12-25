import {
  ForbiddenException,
  NotFoundException,
} from "../../common/exceptions/http.exception";
import { hashIpAddress, sha256Hex } from "../../common/utils/crypto.util";
import type { FunnelAnalytics, FunnelStepBreakdown, FunnelEventType } from "@/shared/schemas/funnel.schema";
import { FunnelRepository } from "./funnel.repository";

/** Minimal event shape the pure aggregator needs (matches a funnel_events row). */
export interface FunnelEventInput {
  sessionKey: string;
  event: FunnelEventType;
  fieldId: string | null;
  createdAt: number;
}

/** Minimal field shape the pure aggregator needs, in display order. */
export interface FunnelFieldInput {
  id: string;
  label: string;
}

/** Rounds to one decimal place, keeping 0 for non-positive denominators. */
function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function rate(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return round1((numerator / denominator) * 100);
}

/**
 * Pure funnel aggregation. Kept free of I/O so the drop-off maths can be unit
 * tested directly. Milestones are deduped per session, and question-level steps
 * are derived from the `fieldId` carried by the client milestones. `submissionCount`
 * is the number of stored responses (server truth) used to reconcile `completed`.
 */
export function computeFunnelAnalytics(
  fieldRows: FunnelFieldInput[],
  events: FunnelEventInput[],
  submissionCount: number
): FunnelAnalytics {
  interface SessionAgg {
    events: Set<FunnelEventType>;
    /** Question ids the session was seen on (from started/abandoned rows). */
    fields: Set<string>;
    /** Latest abandon and latest opened/started row, to tell a final exit from a return. */
    lastAbandonAt: number | null;
    lastActivityAt: number | null;
  }

  const sessions = new Map<string, SessionAgg>();
  let firstEventAt: number | null = null;
  let lastEventAt: number | null = null;

  for (const row of events) {
    let agg = sessions.get(row.sessionKey);
    if (!agg) {
      agg = {
        events: new Set<FunnelEventType>(),
        fields: new Set<string>(),
        lastAbandonAt: null,
        lastActivityAt: null,
      };
      sessions.set(row.sessionKey, agg);
    }
    agg.events.add(row.event);
    if (row.fieldId) agg.fields.add(row.fieldId);
    if (row.event === "abandoned") {
      agg.lastAbandonAt = Math.max(agg.lastAbandonAt ?? row.createdAt, row.createdAt);
    } else if (row.event !== "submitted") {
      agg.lastActivityAt = Math.max(agg.lastActivityAt ?? row.createdAt, row.createdAt);
    }

    if (firstEventAt === null || row.createdAt < firstEventAt) {
      firstEventAt = row.createdAt;
    }
    if (lastEventAt === null || row.createdAt > lastEventAt) {
      lastEventAt = row.createdAt;
    }
  }

  let opened = 0;
  let started = 0;
  let completed = 0;
  let abandoned = 0;
  for (const agg of sessions.values()) {
    if (agg.events.has("opened")) opened += 1;
    if (agg.events.has("started")) started += 1;
    if (agg.events.has("submitted")) {
      completed += 1;
    } else if (
      agg.lastAbandonAt !== null &&
      (agg.lastActivityAt === null || agg.lastAbandonAt >= agg.lastActivityAt)
    ) {
      // A session that left and came back to keep answering is not a final exit.
      abandoned += 1;
    }
  }

  // Position of each question so we can tell whether a session "moved on".
  const orderIndex = new Map<string, number>();
  fieldRows.forEach((field, index) => orderIndex.set(field.id, index));

  const steps: FunnelStepBreakdown[] = fieldRows.map((field) => {
    const index = orderIndex.get(field.id) ?? 0;
    let answered = 0;
    let continued = 0;

    for (const agg of sessions.values()) {
      if (!agg.fields.has(field.id)) continue;
      answered += 1;

      // Continued when the session submitted or was later seen on any question
      // that appears after this one in the form.
      if (agg.events.has("submitted")) {
        continued += 1;
        continue;
      }
      let movedOn = false;
      for (const seenFieldId of agg.fields) {
        const seenIndex = orderIndex.get(seenFieldId);
        if (seenIndex !== undefined && seenIndex > index) {
          movedOn = true;
          break;
        }
      }
      if (movedOn) continued += 1;
    }

    return {
      fieldId: field.id,
      label: field.label,
      answered,
      dropped: Math.max(0, answered - continued),
      continued,
    };
  });

  return {
    totalVisitors: sessions.size,
    opened,
    started,
    completed,
    abandoned,
    openToStartRate: rate(started, opened),
    startToCompleteRate: rate(completed, started),
    overallConversionRate: rate(completed, opened),
    steps,
    firstEventAt,
    lastEventAt,
    submissions: submissionCount,
    submissionGap: submissionCount - completed,
  };
}

/** Derives the stable, salted session key for a visitor + form + IP hash. */
export async function deriveFunnelSessionKey(
  visitorKey: string,
  formId: string,
  ipHash: string,
  appSecret: string
): Promise<string> {
  return sha256Hex(`${appSecret}:funnel:${visitorKey}:${formId}:${ipHash}`);
}

export class FunnelService {
  constructor(private readonly repo: FunnelRepository) {}

  /**
   * Records a single funnel milestone. Deduplication rules:
   *  - `opened` / `submitted`: once per session (ignores fieldId).
   *  - `started` / `abandoned`: once per session per question.
   * Draft forms are ignored so preview visits never pollute real analytics.
   */
  async recordEvent(input: {
    slug: string;
    event: FunnelEventType;
    fieldId?: string | null;
    visitorKey: string;
    clientIp: string;
    appSecret: string;
  }): Promise<void> {
    const formRow = await this.repo.findFormBySlug(input.slug);
    if (!formRow || formRow.status === "draft") return;

    const ipHash = await hashIpAddress(input.clientIp, input.appSecret);
    const sessionKey = await deriveFunnelSessionKey(
      input.visitorKey,
      formRow.id,
      ipHash,
      input.appSecret
    );

    const fieldScoped = input.event === "started" || input.event === "abandoned";
    const fieldId = fieldScoped ? (input.fieldId ?? null) : null;

    const alreadyRecorded = await this.repo.hasSessionEvent(
      formRow.id,
      sessionKey,
      input.event,
      fieldId
    );
    if (alreadyRecorded) return;

    await this.repo.insertEvent({
      id: crypto.randomUUID(),
      formId: formRow.id,
      sessionKey,
      event: input.event,
      fieldId,
      ipHash,
      createdAt: Date.now(),
    });
  }

  /** Aggregated funnel analytics for a form owned by the given admin. */
  async getAnalytics(
    ownerId: string,
    formId: string
  ): Promise<FunnelAnalytics> {
    const formRow = await this.repo.findFormById(formId);
    if (!formRow) {
      throw new NotFoundException("Form not found.");
    }
    if (formRow.ownerId !== ownerId) {
      throw new ForbiddenException("You do not have access to this form.");
    }

    const [fieldRows, eventRows, submissionCount] = await Promise.all([
      this.repo.getActiveFields(formId),
      this.repo.listEvents(formId),
      this.repo.countSubmissions(formId),
    ]);

    return computeFunnelAnalytics(
      fieldRows.map((field) => ({ id: field.id, label: field.label })),
      eventRows.map((row) => ({
        sessionKey: row.sessionKey,
        event: row.event,
        fieldId: row.fieldId,
        createdAt: row.createdAt,
      })),
      submissionCount
    );
  }
}

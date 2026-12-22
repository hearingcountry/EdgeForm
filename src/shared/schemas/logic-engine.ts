import { z } from "zod";
import type { FormField, LogicCondition } from "./form.schema";

/**
 * A file attached to a `file_upload` question. The binary lives in object
 * storage; the answer only carries this reference.
 */
export interface UploadedFileRef {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  url: string;
}

/**
 * Milestones recorded for a public form visit. Used by the funnel analytics
 * feature to build the "opened -> started -> completed" funnel.
 */
export const funnelEventTypeSchema = z.enum([
  "opened",
  "started",
  "submitted",
  "abandoned",
]);
export type FunnelEventType = z.infer<typeof funnelEventTypeSchema>;

export interface FunnelStepBreakdown {
  fieldId: string;
  label: string;
  /** Visitors who answered this question at least once. */
  answered: number;
  /** Visitors who stopped (or submitted) at this question. */
  dropped: number;
  /** Visitors who continued past this question. */
  continued: number;
}

export interface FunnelAnalytics {
  totalVisitors: number;
  opened: number;
  started: number;
  completed: number;
  abandoned: number;
  /** opened -> started -> completed conversion rates in percent. */
  openToStartRate: number;
  startToCompleteRate: number;
  overallConversionRate: number;
  /** Per-question drop-off, ordered by field position. */
  steps: FunnelStepBreakdown[];
  /** Oldest event timestamp for the selected window, if any. */
  firstEventAt: number | null;
  lastEventAt: number | null;
}

export const funnelEventRequestSchema = z.object({
  event: funnelEventTypeSchema,
  fieldId: z.string().max(64).optional(),
  /** Opaque client-side visitor key, hashed server-side before storage. */
  visitorKey: z.string().min(8).max(200),
});
export type FunnelEventRequest = z.infer<typeof funnelEventRequestSchema>;

/**
 * Evaluates a single condition against the answers collected so far.
 * Unknown source fields or unanswered sources never match, except for the
 * explicit "is answered" / "is not answered" operators.
 */
export function evaluateCondition(
  condition: LogicCondition,
  answers: Record<string, unknown>
): boolean {
  const raw = answers[condition.sourceFieldId];
  const isEmpty =
    raw === undefined ||
    raw === null ||
    raw === "" ||
    (Array.isArray(raw) && raw.length === 0);

  switch (condition.operator) {
    case "is_answered":
      return !isEmpty;
    case "is_not_answered":
      return isEmpty;
    case "equals":
      if (isEmpty) return false;
      if (Array.isArray(raw)) {
        return raw.map((v) => String(v)).includes(condition.value);
      }
      return String(raw) === condition.value;
    case "not_equals":
      if (isEmpty) return true;
      if (Array.isArray(raw)) {
        return !raw.map((v) => String(v)).includes(condition.value);
      }
      return String(raw) !== condition.value;
    case "contains":
      if (isEmpty) return false;
      if (Array.isArray(raw)) {
        return raw.map((v) => String(v)).includes(condition.value);
      }
      return String(raw).toLowerCase().includes(condition.value.toLowerCase());
    case "greater_than": {
      if (isEmpty) return false;
      const numeric = Number(raw);
      if (Number.isNaN(numeric)) return false;
      return numeric > Number(condition.value);
    }
    case "less_than": {
      if (isEmpty) return false;
      const numeric = Number(raw);
      if (Number.isNaN(numeric)) return false;
      return numeric < Number(condition.value);
    }
  }
}

/**
 * Resolves the effective visibility and required state of a field.
 *
 * - `action: "show"`  -> the field is visible only when every condition matches.
 * - `action: "hide"`  -> the field is hidden when every condition matches.
 * - `action: "require"`-> the field is always visible but becomes required when
 *                        every condition matches.
 */
export function resolveFieldState(
  field: FormField,
  answers: Record<string, unknown>
): { visible: boolean; required: boolean } {
  const conditions = field.logic?.conditions ?? [];
  const hasConditions = conditions.length > 0;
  const allMatch =
    hasConditions &&
    conditions.every((condition) => evaluateCondition(condition, answers));

  const action = field.logic?.action ?? "show";
  let visible = true;
  let required = field.isRequired;

  if (action === "show") {
    visible = hasConditions ? allMatch : true;
  } else if (action === "hide") {
    visible = hasConditions ? !allMatch : true;
  } else if (action === "require") {
    visible = true;
    if (allMatch) required = true;
  }

  return { visible, required };
}

/**
 * Filters a field list down to the fields that should currently be shown and
 * returns the effective required flags for them.
 */
export function resolveVisibleFields(
  fields: FormField[],
  answers: Record<string, unknown>
): Array<FormField & { effectiveRequired: boolean }> {
  const result: Array<FormField & { effectiveRequired: boolean }> = [];
  for (const field of fields) {
    const state = resolveFieldState(field, answers);
    if (!state.visible) continue;
    result.push({ ...field, isRequired: state.required, effectiveRequired: state.required });
  }
  return result;
}

/**
 * Replaces `{fieldId}` placeholders inside a template with the respondent's
 * answer for that field. Unknown fields are left untouched.
 */
export function resolvePipedText(
  template: string,
  fields: FormField[],
  answers: Record<string, unknown>
): string {
  if (!template.includes("{")) return template;
  return template.replace(/\{([a-zA-Z0-9_-]{1,64})\}/g, (match, fieldId) => {
    const field = fields.find((f) => f.id === fieldId);
    if (!field) return match;
    const value = answers[fieldId];
    if (value === undefined || value === null) return "";
    if (Array.isArray(value)) return value.map((v) => String(v)).join(", ");
    return String(value);
  });
}

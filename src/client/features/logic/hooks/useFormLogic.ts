import * as React from "react";
import {
  pickActiveAnswers,
  resolveHiddenValues,
  resolveVisibleFields,
} from "@/shared/schemas/logic-engine";
import type { AnswerValue, FormField, FormSettings } from "@/shared/types";

export { slugifyFieldLabel } from "@/shared/schemas/logic-engine";

/**
 * Runtime helper for conditional logic, answer piping and hidden fields.
 *
 * The player uses this to:
 *  - compute the values of hidden fields from URL query parameters / defaults,
 *  - merge those values into the answer set so piping & logic can use them,
 *  - resolve which questions are currently visible (respecting `logic`),
 *  - expose the list of hidden field ids so they are never rendered.
 *
 * `visibleFields` entries carry `effectiveRequired`, matching the shape returned
 * by the shared logic engine.
 */

export type ResolvedField = FormField & { effectiveRequired: boolean };

export interface FormLogicResult {
  hiddenFieldIds: Set<string>;
  hiddenFields: FormField[];
  /** Renderable fields that pass their `logic` rule right now. */
  visibleFields: ResolvedField[];
  /** Renderable fields ignoring conditional visibility (stable count). */
  renderableFields: FormField[];
  /** Store answers merged with the computed hidden field values. */
  mergedAnswers: Record<string, AnswerValue>;
}

/** Reads the current URL query string, tolerating non-browser environments. */
export function readUrlQueryParams(search?: string): URLSearchParams {
  if (typeof search === "string") return new URLSearchParams(search);
  if (typeof window === "undefined") return new URLSearchParams();
  return new URLSearchParams(window.location.search);
}

/**
 * Computes the final value for every hidden field:
 *  1. URL query parameter named after the field id, then after the slugified label,
 *  2. otherwise the configured default from `settings.hiddenDefaults`,
 *  3. then overridden by `pipeFrom` (the source question's answer) when present,
 *  4. finally `{fieldId}` placeholders inside the value are resolved.
 */
export function computeHiddenValues(
  hiddenFields: FormField[],
  settings: FormSettings,
  allFields: FormField[],
  answers: Record<string, AnswerValue>,
  search?: string
): Record<string, AnswerValue> {
  return resolveHiddenValues(hiddenFields, settings, allFields, answers, {
    query: readUrlQueryParams(search),
  });
}

/** Pure computation shared by the hook and tests. */
export function computeFormLogic(
  fields: FormField[],
  settings: FormSettings,
  answers: Record<string, AnswerValue>,
  search?: string
): FormLogicResult {
  const hiddenFieldIds = new Set(settings.hiddenFieldIds);
  const hiddenFields = fields.filter((field) => hiddenFieldIds.has(field.id));
  const renderableFields = fields.filter(
    (field) => !hiddenFieldIds.has(field.id)
  );

  const activeAnswers = pickActiveAnswers(fields, answers);
  const hiddenValues = computeHiddenValues(
    hiddenFields,
    settings,
    fields,
    activeAnswers,
    search
  );
  const mergedAnswers: Record<string, AnswerValue> = {
    ...activeAnswers,
    ...hiddenValues,
  };

  const visibleFields = resolveVisibleFields(renderableFields, mergedAnswers);

  return {
    hiddenFieldIds,
    hiddenFields,
    renderableFields,
    visibleFields,
    mergedAnswers,
  };
}

export function useFormLogic(
  fields: FormField[],
  settings: FormSettings,
  answers: Record<string, AnswerValue>
): FormLogicResult {
  const search = typeof window === "undefined" ? "" : window.location.search;
  return React.useMemo(
    () => computeFormLogic(fields, settings, answers, search),
    [fields, settings, answers, search]
  );
}

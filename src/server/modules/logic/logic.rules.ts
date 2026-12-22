import {
  pickActiveAnswers,
  resolveHiddenValues,
  resolveVisibleFields,
} from "@/shared/schemas/logic-engine";
import type { AnswerValue } from "@/shared/schemas/submission.schema";
import type { FormField, FormSettings } from "@/shared/schemas/form.schema";

/**
 * Shared, side-effect-free rules used by the player submit path.
 *
 * The player module owns the HTTP surface, but the conditional-visibility
 * semantics belong here so both the runtime player and the authoritative
 * server-side validation resolve fields the same way.
 */

export interface SubmittableFields {
  visibleFields: FormField[];
  hiddenFields: FormField[];
  answers: Record<string, AnswerValue>;
}

/**
 * Resolves which questions the server should validate for a submission:
 *  - questions hidden by conditional logic are skipped entirely, so a
 *    DB-required question that is not visible never blocks the submit;
 *  - hidden (URL/default) fields are still validated, but with `isRequired`
 *    cleared so a missing value never blocks the submit;
 *  - `action: "require"` rules are honoured through `effectiveRequired`.
 *
 * Fill in missing hidden values before evaluating any conditions that use them.
 */
export function resolveSubmittableFields(
  allFields: FormField[],
  settings: FormSettings,
  answers: Record<string, AnswerValue>
): SubmittableFields {
  const hiddenFieldIds = new Set(settings.hiddenFieldIds);
  const renderable = allFields.filter((field) => !hiddenFieldIds.has(field.id));

  const hidden = allFields
    .filter((field) => hiddenFieldIds.has(field.id))
    .map((field) => ({ ...field, isRequired: false }));

  const activeAnswers = pickActiveAnswers(allFields, answers);
  const resolvedAnswers = {
    ...activeAnswers,
    ...resolveHiddenValues(hidden, settings, allFields, activeAnswers, { submitted: true }),
  };
  return {
    visibleFields: resolveVisibleFields(renderable, resolvedAnswers),
    hiddenFields: hidden,
    answers: resolvedAnswers,
  };
}

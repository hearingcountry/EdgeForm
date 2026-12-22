import { queryOptions, useQuery } from "@tanstack/react-query";
import { logicApi } from "@/client/lib/api-logic";

/**
 * TanStack Query hooks for the conditional logic domain. Field options feed the
 * builder inspector dropdowns; the evaluator is available for previews.
 */

export const logicFieldOptionsQueryOptions = (formId: string) =>
  queryOptions({
    queryKey: ["logic", "field-options", formId] as const,
    queryFn: () => logicApi.fieldOptions(formId),
    enabled: Boolean(formId),
  });

export function useLogicFieldOptions(formId: string, enabled = true) {
  return useQuery({
    ...logicFieldOptionsQueryOptions(formId),
    enabled: Boolean(formId) && enabled,
  });
}

export function useLogicEvaluation(
  formId: string,
  answers: Record<string, unknown>,
  enabled = false
) {
  return useQuery({
    queryKey: ["logic", "evaluate", formId, answers] as const,
    queryFn: () => logicApi.evaluate(formId, answers),
    enabled: Boolean(formId) && enabled,
  });
}

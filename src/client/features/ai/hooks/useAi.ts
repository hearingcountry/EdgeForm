import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { AiConfig } from "@/shared/schemas/automation.schema";
import type {
  GenerateFormRequest,
  SummarizeRequest,
} from "@/shared/schemas/ai.schema";
import { aiApi } from "@/client/lib/api-ai";

/**
 * TanStack Query hooks for the AI domain: form generation, answer
 * summarization, and per-form AI configuration.
 */

export const aiSummaryQueryOptions = (formId: string) =>
  queryOptions({
    queryKey: ["ai", "summary", formId] as const,
    queryFn: () => aiApi.getSummary(formId),
    enabled: Boolean(formId),
  });

export const aiConfigQueryOptions = (formId: string) =>
  queryOptions({
    queryKey: ["ai", "config", formId] as const,
    queryFn: () => aiApi.getConfig(formId),
    enabled: Boolean(formId),
  });

export function useAiSummary(formId: string, enabled = true) {
  return useQuery({
    ...aiSummaryQueryOptions(formId),
    enabled: Boolean(formId) && enabled,
  });
}

export function useAiConfig(formId: string, enabled = true) {
  return useQuery({
    ...aiConfigQueryOptions(formId),
    enabled: Boolean(formId) && enabled,
  });
}

export function useSaveAiConfig(formId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (config: AiConfig) => aiApi.saveConfig(formId, config),
    onSuccess: (data) => {
      queryClient.setQueryData(["ai", "config", formId], data);
    },
  });
}

export function useGenerateForm(formId: string) {
  return useMutation({
    mutationFn: (input: GenerateFormRequest) => aiApi.generateForm(formId, input),
  });
}

export function useSummarizeAnswers(formId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SummarizeRequest) => aiApi.summarize(formId, input),
    onSuccess: (data) => {
      queryClient.setQueryData(["ai", "summary", formId], data);
    },
  });
}

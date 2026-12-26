import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api } from "@/client/lib/api";
import type {
  CreateFormInput,
  ReplaceFieldsInput,
  UpdateFormInput,
} from "@/shared/types";

export const formsListQueryOptions = () =>
  queryOptions({
    queryKey: ["forms", "list"] as const,
    queryFn: () => api.forms.list(),
  });

export const formDetailQueryOptions = (id: string) =>
  queryOptions({
    queryKey: ["forms", "detail", id] as const,
    queryFn: () => api.forms.get(id),
    enabled: Boolean(id),
  });

export function useFormsList(enabled = true) {
  return useQuery({
    ...formsListQueryOptions(),
    enabled,
  });
}

export function useSearchResponses(search: string, enabled = true) {
  return useQuery({
    queryKey: ["forms", "search-responses", search] as const,
    queryFn: () => api.forms.searchResponses(search),
    enabled: enabled && search.trim().length >= 2,
  });
}

export function useFormDetail(id: string) {
  return useQuery(formDetailQueryOptions(id));
}

export function useCreateForm() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateFormInput) => api.forms.create(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["forms", "list"] });
    },
  });
}

export function useUpdateForm(formId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateFormInput) => api.forms.update(formId, input),
    onSuccess: (data) => {
      queryClient.setQueryData(["forms", "detail", formId], data);
      void queryClient.invalidateQueries({ queryKey: ["forms", "list"] });
    },
  });
}

export function useReplaceFields(formId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ReplaceFieldsInput) =>
      api.forms.replaceFields(formId, input),
    onSuccess: (data) => {
      queryClient.setQueryData(["forms", "detail", formId], data);
      void queryClient.invalidateQueries({ queryKey: ["forms", "list"] });
    },
  });
}

export function useDuplicateForm() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.forms.duplicate(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["forms", "list"] });
    },
  });
}

export function useDeleteForm() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.forms.remove(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["forms", "list"] });
    },
  });
}

export function useQuickUpdateFormStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; status: "draft" | "published" | "closed" }) =>
      api.forms.update(input.id, { status: input.status }),
    onSuccess: async (_, vars) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["forms", "list"] }),
        queryClient.invalidateQueries({ queryKey: ["forms", "detail", vars.id] }),
      ]);
    },
  });
}

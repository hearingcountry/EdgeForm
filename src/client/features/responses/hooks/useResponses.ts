import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api } from "@/client/lib/api";

export const submissionsListQueryOptions = (
  formId: string,
  page: number,
  limit = 25,
  search = "",
  days = 0
) =>
  queryOptions({
    queryKey: ["submissions", formId, "list", page, limit, search, days] as const,
    queryFn: () => api.submissions.list(formId, page, limit, search, days),
    placeholderData: (previous) => previous,
    enabled: Boolean(formId),
  });

export const submissionsAnalyticsQueryOptions = (formId: string) =>
  queryOptions({
    queryKey: ["submissions", formId, "analytics"] as const,
    queryFn: () => api.submissions.analytics(formId),
    enabled: Boolean(formId),
  });

export function useSubmissionsList(formId: string, page: number, search = "", days = 0) {
  return useQuery(submissionsListQueryOptions(formId, page, 25, search, days));
}

export function useSubmissionsAnalytics(formId: string) {
  return useQuery(submissionsAnalyticsQueryOptions(formId));
}

export function useDeleteSubmission(formId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (submissionId: string) =>
      api.submissions.remove(formId, submissionId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["submissions", formId] }),
        queryClient.invalidateQueries({ queryKey: ["forms", "detail", formId] }),
        queryClient.invalidateQueries({ queryKey: ["forms", "list"] }),
      ]);
    },
  });
}

export function useUpdateSubmissionStatus(formId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: { isRead?: boolean; isStarred?: boolean; isDone?: boolean } }) => api.submissions.updateStatus(formId, id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["submissions", formId, "list"] }),
  });
}

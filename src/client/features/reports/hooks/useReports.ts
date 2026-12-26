import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { reportsApi } from "@/client/lib/api-reports";
import type { AbuseReportStatus } from "@/shared/schemas/report.schema";

/** TanStack Query hooks for abuse reports. Status changes refresh the list. */

export const abuseReportsQueryOptions = (formId: string) =>
  queryOptions({
    queryKey: ["reports", formId] as const,
    queryFn: () => reportsApi.list(formId),
    enabled: Boolean(formId),
  });

export function useAbuseReports(formId: string) {
  return useQuery(abuseReportsQueryOptions(formId));
}

export function useUpdateAbuseReportStatus(formId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ reportId, status }: { reportId: string; status: AbuseReportStatus }) =>
      reportsApi.updateStatus(formId, reportId, status),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["reports", formId] });
    },
  });
}

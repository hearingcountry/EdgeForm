import { queryOptions, useQuery } from "@tanstack/react-query";
import { funnelApi } from "@/client/lib/api-funnel";
import type { FunnelAnalytics } from "@/shared/schemas/funnel.schema";

export const funnelAnalyticsQueryOptions = (formId: string) =>
  queryOptions({
    queryKey: ["funnel", formId, "analytics"] as const,
    queryFn: () => funnelApi.analytics(formId),
    enabled: Boolean(formId),
  });

export function useFunnelAnalytics(formId: string) {
  return useQuery(funnelAnalyticsQueryOptions(formId));
}

export type { FunnelAnalytics };

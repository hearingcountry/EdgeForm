import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { automationApi } from "@/client/lib/api-automation";
import type { EmailConfig, WebhookConfig } from "@/shared/types";

/**
 * TanStack Query hooks for the automation domain. Configuration is cached per
 * form; saving invalidates both the config and the delivery log.
 */

export const automationConfigQueryOptions = (formId: string) =>
  queryOptions({
    queryKey: ["automation", formId, "config"] as const,
    queryFn: () => automationApi.get(formId),
    enabled: Boolean(formId),
  });

export const automationDeliveriesQueryOptions = (formId: string) =>
  queryOptions({
    queryKey: ["automation", formId, "deliveries"] as const,
    queryFn: () => automationApi.deliveries(formId),
    enabled: Boolean(formId),
  });

export function useAutomationConfig(formId: string, enabled = true) {
  return useQuery({
    ...automationConfigQueryOptions(formId),
    enabled: Boolean(formId) && enabled,
  });
}

export function useAutomationDeliveries(formId: string, enabled = true) {
  return useQuery({
    ...automationDeliveriesQueryOptions(formId),
    enabled: Boolean(formId) && enabled,
  });
}

export function useSaveWebhookConfig(formId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (config: WebhookConfig) =>
      automationApi.saveWebhook(formId, config),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["automation", formId],
      });
    },
  });
}

export function useSaveEmailConfig(formId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (config: EmailConfig) => automationApi.saveEmail(formId, config),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["automation", formId],
      });
    },
  });
}

/** Refreshes the log after success and after a rejected retry (its state may have changed). */
export function useRetryDelivery(formId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (deliveryId: string) =>
      automationApi.retryDelivery(formId, deliveryId),
    onSettled: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["automation", formId, "deliveries"],
      });
    },
  });
}

export function useTestWebhook(formId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => automationApi.testWebhook(formId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["automation", formId, "deliveries"],
      });
    },
  });
}

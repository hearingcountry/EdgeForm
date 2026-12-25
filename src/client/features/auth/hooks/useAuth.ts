import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api } from "@/client/lib/api";
import type { DevLoginInput } from "@/shared/types";

export const authMeQueryOptions = () =>
  queryOptions({
    queryKey: ["auth", "me"] as const,
    queryFn: () => api.auth.me(),
    staleTime: 60_000,
    retry: false,
  });

export function useAuth() {
  return useQuery(authMeQueryOptions());
}

export function useDevLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: DevLoginInput) => api.auth.devLogin(input),
    onSuccess: async () => {
      queryClient.clear();
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.auth.logout(),
    onSuccess: async () => {
      queryClient.clear();
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    },
  });
}

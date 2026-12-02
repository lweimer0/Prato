"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthUser } from "@/features/auth/hooks/use-auth";
import {
  finishFasting,
  getFastingDashboard,
  startFasting,
} from "@/services/fasting.service";
import type { FastingProtocolId } from "@/types/fasting";

const fastingQueryKey = ["fasting", "dashboard"] as const;

export function useFastingDashboard() {
  const authSession = useAuthUser();
  const uid = authSession.data?.uid;
  const fastingQuery = useQuery({
    queryKey: [...fastingQueryKey, uid ?? null],
    queryFn: () => {
      if (!uid) throw new Error("Entre na sua conta para consultar seus jejuns.");
      return getFastingDashboard(uid);
    },
    enabled: Boolean(uid),
    staleTime: 30_000,
    refetchOnMount: "always",
  });

  return { authSession, fastingQuery };
}

export function useStartFasting() {
  const authSession = useAuthUser();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (protocolId: FastingProtocolId) => {
      const uid = authSession.data?.uid;
      if (!uid) throw new Error("Entre na sua conta para iniciar um jejum.");
      return startFasting(protocolId, uid);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: fastingQueryKey }),
  });
}

export function useFinishFasting() {
  const authSession = useAuthUser();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => {
      const uid = authSession.data?.uid;
      if (!uid) throw new Error("Entre na sua conta para finalizar o jejum.");
      return finishFasting(uid);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: fastingQueryKey }),
  });
}

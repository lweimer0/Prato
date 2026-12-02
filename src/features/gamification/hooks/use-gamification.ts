"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthUser } from "@/features/auth/hooks/use-auth";
import {
  awardDiaryDay,
  getGamificationRecords,
} from "@/services/gamification.service";
import type { GamificationStatus } from "@/types/gamification";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readStatus(value: unknown): GamificationStatus | null {
  if (
    !isRecord(value) ||
    typeof value.hasPremiumAccess !== "boolean" ||
    (value.message !== null && typeof value.message !== "string")
  ) {
    return null;
  }
  return {
    hasPremiumAccess: value.hasPremiumAccess,
    message: value.message,
  };
}

export function useGamification(localDate: string) {
  const authSession = useAuthUser();
  const queryClient = useQueryClient();
  const uid = authSession.data?.uid;

  const statusQuery = useQuery({
    queryKey: ["gamification", "status", uid ?? null],
    queryFn: async () => {
      if (!authSession.data) {
        throw new Error("Entre na sua conta para acessar a gamificação.");
      }
      let token: string;
      try {
        token = await authSession.data.getIdToken();
      } catch {
        throw new Error("Não foi possível validar sua sessão. Entre novamente.");
      }
      let response: Response;
      try {
        response = await fetch("/api/gamification/status", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
      } catch {
        throw new Error("Não foi possível verificar seu acesso. Tente novamente.");
      }
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          isRecord(body) && typeof body.message === "string"
            ? body.message
            : "Não foi possível verificar seu acesso. Tente novamente.",
        );
      }
      const status = readStatus(body);
      if (!status) {
        throw new Error("O serviço de gamificação retornou um estado inválido.");
      }
      return status;
    },
    enabled: Boolean(uid),
    staleTime: 60_000,
  });

  const hasPremiumAccess = statusQuery.data?.hasPremiumAccess === true;
  const recordsQuery = useQuery({
    queryKey: ["gamification", "records", uid ?? null],
    queryFn: () => {
      if (!uid) throw new Error("Entre na sua conta para carregar seu progresso.");
      return getGamificationRecords(uid);
    },
    enabled: Boolean(uid && hasPremiumAccess),
  });

  const awardMutation = useMutation({
    mutationFn: async () => {
      if (!uid || !localDate) {
        throw new Error("Não foi possível identificar sua sessão ou a data.");
      }
      return awardDiaryDay(localDate, uid);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["gamification", "records", uid ?? null],
      });
    },
  });

  return {
    authSession,
    statusQuery,
    recordsQuery,
    awardMutation,
    hasPremiumAccess,
  };
}

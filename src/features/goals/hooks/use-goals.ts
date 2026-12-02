"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthUser } from "@/features/auth/hooks/use-auth";
import {
  getUserGoalPlan,
  saveUserGoalPlan,
} from "@/services/goals.service";
import type { GoalInput } from "@/types/goals";

export function useUserGoals() {
  const authSession = useAuthUser();
  const uid = authSession.data?.uid;
  const goalsQuery = useQuery({
    queryKey: ["goals", "current", uid ?? null],
    queryFn: () => {
      if (!uid) throw new Error("Entre na sua conta para acessar suas metas.");
      return getUserGoalPlan(uid);
    },
    enabled: Boolean(uid),
    staleTime: 0,
    refetchOnMount: "always",
  });
  return { authSession, goalsQuery };
}

export function useSaveUserGoals() {
  const authSession = useAuthUser();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: GoalInput) => {
      const uid = authSession.data?.uid;
      if (!uid) throw new Error("Entre na sua conta para salvar suas metas.");
      return saveUserGoalPlan(input, uid);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["goals", "current"] }),
  });
}

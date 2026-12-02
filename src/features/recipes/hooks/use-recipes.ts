"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthUser } from "@/features/auth/hooks/use-auth";
import {
  getRecipeCatalog,
  getRecipeDetails,
  getWeeklyRecipePlan,
  saveWeeklyRecipePlan,
} from "@/services/recipes.service";
import type {
  RecipeCategoryFilter,
  WeeklyRecipePlanInput,
} from "@/types/recipes";

export function useRecipeCatalog(
  search: string,
  category: RecipeCategoryFilter,
) {
  const catalogQuery = useQuery({
    queryKey: ["recipes", "catalog", search.trim(), category],
    queryFn: () => getRecipeCatalog(search, category),
    staleTime: Infinity,
  });
  return { catalogQuery };
}

export function useRecipeDetails(
  recipeId: string | null,
  hasPremiumAccess: boolean,
) {
  const recipeQuery = useQuery({
    queryKey: ["recipes", "detail", recipeId, hasPremiumAccess],
    queryFn: () => {
      if (!recipeId) throw new Error("Selecione uma receita.");
      const recipe = getRecipeDetails(recipeId, hasPremiumAccess);
      if (!recipe) throw new Error("Esta receita não está disponível.");
      return recipe;
    },
    enabled: Boolean(recipeId),
    staleTime: Infinity,
  });
  return { recipeQuery };
}

export function useWeeklyRecipePlan(
  weekStart: string,
  hasPremiumAccess: boolean,
) {
  const authSession = useAuthUser();
  const uid = authSession.data?.uid;
  const planQuery = useQuery({
    queryKey: [
      "recipes",
      "planner",
      uid ?? null,
      weekStart,
      hasPremiumAccess,
    ],
    queryFn: () => {
      if (!uid) throw new Error("Entre na sua conta para acessar o planner.");
      return getWeeklyRecipePlan(weekStart, uid, hasPremiumAccess);
    },
    enabled: Boolean(uid && weekStart && hasPremiumAccess),
    staleTime: 30_000,
  });

  return { authSession, planQuery };
}

export function useSaveWeeklyRecipePlan(hasPremiumAccess: boolean) {
  const authSession = useAuthUser();
  const queryClient = useQueryClient();
  const uid = authSession.data?.uid;

  return useMutation({
    mutationFn: (plan: WeeklyRecipePlanInput) => {
      if (!uid) throw new Error("Entre na sua conta para salvar o planner.");
      return saveWeeklyRecipePlan(plan, uid, hasPremiumAccess);
    },
    onSuccess: (_data, plan) =>
      queryClient.invalidateQueries({
        queryKey: [
          "recipes",
          "planner",
          uid ?? null,
          plan.weekStart,
          hasPremiumAccess,
        ],
      }),
  });
}

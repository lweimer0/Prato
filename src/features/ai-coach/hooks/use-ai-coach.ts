"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getDailyFoodEntries } from "@/services/diary.service";
import { getUserGoalPlan } from "@/services/goals.service";
import { useAuthUser } from "@/features/auth/hooks/use-auth";
import { summarizeDiaryDay } from "@/features/diary/summary";
import type {
  AiCoachContext,
  AiCoachMessage,
  AiCoachQuota,
  AiCoachStatus,
} from "@/types/ai-coach";

function sumKnown(values: Array<number | null>): number | null {
  const known = values.filter((value): value is number => value !== null);
  return known.length > 0
    ? known.reduce((sum, value) => sum + value, 0)
    : null;
}

function buildContext(
  localDate: string,
  goalPlan: Awaited<ReturnType<typeof getUserGoalPlan>>,
  entries: Awaited<ReturnType<typeof getDailyFoodEntries>>,
): AiCoachContext {
  const summary = summarizeDiaryDay(localDate, entries);
  const mealFoods = new Map<string, string[]>();
  for (const entry of entries) {
    const foods = mealFoods.get(entry.meal) ?? [];
    if (foods.length < 5) foods.push(entry.product.name.slice(0, 80));
    mealFoods.set(entry.meal, foods);
  }

  return {
    localDate,
    profile: goalPlan
      ? {
          calculationSex: goalPlan.profile.calculationSex,
          ageYears: goalPlan.profile.ageYears,
          heightCm: goalPlan.profile.heightCm,
          weightKg: goalPlan.profile.weightKg,
          activityLevel: goalPlan.profile.activityLevel,
        }
      : null,
    target: goalPlan
      ? {
          direction: goalPlan.target.direction,
          dailyCaloriesKcal: goalPlan.target.dailyCaloriesKcal,
          proteinGrams: goalPlan.target.proteinGrams,
          carbohydrateGrams: goalPlan.target.carbohydrateGrams,
          fatGrams: goalPlan.target.fatGrams,
          fiberTargetGrams: goalPlan.target.fiberTargetGrams,
        }
      : null,
    intake: {
      caloriesKcal: summary.totals.calories,
      proteinGrams: summary.totals.proteinGrams,
      carbohydrateGrams: summary.totals.carbohydrateGrams,
      fatGrams: summary.totals.fatGrams,
      fiberGrams: sumKnown(
        entries.map((entry) => entry.nutrition.fiberGrams),
      ),
      meals: [...mealFoods].map(([meal, foods]) => ({ meal, foods })),
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isQuota(value: unknown): value is AiCoachQuota {
  return (
    isRecord(value) &&
    typeof value.limit === "number" &&
    typeof value.used === "number" &&
    typeof value.remaining === "number" &&
    typeof value.resetsAt === "string"
  );
}

function isAiCoachStatus(value: unknown): value is AiCoachStatus {
  return (
    isRecord(value) &&
    typeof value.hasMaxAccess === "boolean" &&
    typeof value.configured === "boolean" &&
    (value.quota === null || isQuota(value.quota)) &&
    (value.message === null || typeof value.message === "string")
  );
}

function readApiMessage(value: unknown): string | null {
  return isRecord(value) && typeof value.message === "string"
    ? value.message
    : null;
}

async function getIdToken(
  user: NonNullable<ReturnType<typeof useAuthUser>["data"]>,
): Promise<string> {
  try {
    return await user.getIdToken();
  } catch {
    throw new Error("Não foi possível validar sua sessão. Entre novamente.");
  }
}

export function useAiCoachStatus() {
  const authSession = useAuthUser();
  const uid = authSession.data?.uid;
  const statusQuery = useQuery({
    queryKey: ["ai-coach", "status", uid ?? null],
    queryFn: async () => {
      if (!authSession.data) {
        throw new Error("Entre na sua conta para acessar o AI Coach.");
      }
      const token = await getIdToken(authSession.data);
      const response = await fetch("/api/ai-coach/status", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          readApiMessage(body) ??
            "Não foi possível consultar o acesso ao AI Coach.",
        );
      }
      if (!isAiCoachStatus(body)) {
        throw new Error("O serviço AI Coach retornou uma resposta inválida.");
      }
      return body;
    },
    enabled: Boolean(uid),
    staleTime: 30_000,
  });
  return { authSession, statusQuery };
}

export function useAiCoachContext(localDate: string, enabled: boolean) {
  const authSession = useAuthUser();
  const uid = authSession.data?.uid;
  const contextQuery = useQuery({
    queryKey: ["ai-coach", "context", uid ?? null, localDate],
    queryFn: async () => {
      if (!uid) throw new Error("Entre na sua conta para carregar o contexto.");
      const [goalPlan, entries] = await Promise.all([
        getUserGoalPlan(uid),
        getDailyFoodEntries(localDate, uid),
      ]);
      return buildContext(localDate, goalPlan, entries);
    },
    enabled: Boolean(uid && localDate && enabled),
    staleTime: 30_000,
  });
  return contextQuery;
}

export function useSendAiCoachMessage() {
  const authSession = useAuthUser();
  const queryClient = useQueryClient();
  const uid = authSession.data?.uid;
  return useMutation({
    mutationFn: async (input: {
      messages: AiCoachMessage[];
      context: AiCoachContext;
    }) => {
      if (!authSession.data) {
        throw new Error("Entre na sua conta para conversar com o AI Coach.");
      }
      const token = await getIdToken(authSession.data);
      let response: Response;
      try {
        response = await fetch("/api/gemini", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(input),
          cache: "no-store",
        });
      } catch {
        throw new Error("Não foi possível enviar sua mensagem. Verifique a conexão.");
      }

      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          readApiMessage(body) ??
            "Não foi possível gerar uma resposta. Tente novamente.",
        );
      }
      if (
        !isRecord(body) ||
        typeof body.reply !== "string" ||
        !isQuota(body.quota)
      ) {
        throw new Error("O AI Coach retornou uma resposta inválida.");
      }
      return { reply: body.reply, quota: body.quota };
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["ai-coach", "status", uid ?? null],
      }),
    onError: () =>
      queryClient.invalidateQueries({
        queryKey: ["ai-coach", "status", uid ?? null],
      }),
  });
}

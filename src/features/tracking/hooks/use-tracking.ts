"use client";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthUser } from "@/features/auth/hooks/use-auth";
import { useDiaryDay } from "@/features/diary/hooks/use-diary";
import { isValidDiaryDate } from "@/features/diary/date";
import {
  addWaterEntry,
  getWaterEntries,
  getWeightEntries,
  saveWeightEntry,
} from "@/services/tracking.service";
import { summarizeTrackingNutrition } from "@/features/tracking/nutrition-summary";

export function useTrackingNutrition(date: string) {
  const { authSession, diaryQuery } = useDiaryDay(date, {
    staleTime: 0,
    refetchOnMount: "always",
  });
  const nutrients = useMemo(
    () => summarizeTrackingNutrition(diaryQuery.data?.entries ?? []),
    [diaryQuery.data?.entries],
  );
  return { authSession, diaryQuery, nutrients };
}

export function useWeightHistory(startDate: string, endDate: string) {
  const authSession = useAuthUser();
  const uid = authSession.data?.uid;
  const weightQuery = useQuery({
    queryKey: ["tracking", "weight", uid ?? null, startDate, endDate],
    queryFn: () => {
      if (!uid) throw new Error("Entre na sua conta para ver seu peso.");
      return getWeightEntries(startDate, endDate, uid);
    },
    enabled: Boolean(
      uid && isValidDiaryDate(startDate) && isValidDiaryDate(endDate),
    ),
    staleTime: 30_000,
  });
  return { authSession, weightQuery };
}

export function useSaveWeight() {
  const authSession = useAuthUser();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ date, weightKg }: { date: string; weightKg: number }) => {
      const uid = authSession.data?.uid;
      if (!uid) throw new Error("Entre na sua conta para registrar seu peso.");
      return saveWeightEntry(date, weightKg, uid);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["tracking", "weight"] }),
  });
}

export function useWaterDay(date: string) {
  const authSession = useAuthUser();
  const uid = authSession.data?.uid;
  const waterQuery = useQuery({
    queryKey: ["tracking", "water", uid ?? null, date],
    queryFn: () => {
      if (!uid) throw new Error("Entre na sua conta para ver seu consumo de água.");
      return getWaterEntries(date, uid);
    },
    enabled: Boolean(uid && isValidDiaryDate(date)),
    staleTime: 30_000,
  });
  return { authSession, waterQuery };
}

export function useAddWaterEntry() {
  const authSession = useAuthUser();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ date, amountMl }: { date: string; amountMl: number }) => {
      const uid = authSession.data?.uid;
      if (!uid) throw new Error("Entre na sua conta para registrar água.");
      return addWaterEntry(date, amountMl, uid);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["tracking", "water"] }),
  });
}

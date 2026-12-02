"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuthUser } from "@/features/auth/hooks/use-auth";
import { getDailyFoodEntries } from "@/services/diary.service";
import { isValidDiaryDate } from "@/features/diary/date";
import { summarizeDiaryDay } from "@/features/diary/summary";

export function useDiaryDay(
  date: string,
  options: { staleTime?: number; refetchOnMount?: boolean | "always" } = {},
) {
  const authSession = useAuthUser();
  const uid = authSession.data?.uid;

  const diaryQuery = useQuery({
    queryKey: ["food-log", "entries", uid ?? null, date],
    queryFn: () => {
      if (!uid) {
        throw new Error("Entre na sua conta para ver seu diário.");
      }
      return getDailyFoodEntries(date, uid);
    },
    enabled: Boolean(uid && isValidDiaryDate(date)),
    staleTime: options.staleTime ?? 30_000,
    refetchOnMount: options.refetchOnMount,
    select: (entries) => summarizeDiaryDay(date, entries),
  });

  return { authSession, diaryQuery };
}

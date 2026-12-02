"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { addFoodLogEntry } from "@/services/food-log.service";
import { useDiaryUiStore } from "@/features/diary/store/diary-ui.store";
import type { FoodLogEntryInput } from "@/types/food-log";

export function useAddFoodLogEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (entry: FoodLogEntryInput) => addFoodLogEntry(entry),
    onSuccess: async ({ localDate }) => {
      useDiaryUiStore.getState().setSelectedDate(localDate);
      await queryClient.invalidateQueries({
        queryKey: ["food-log", "entries"],
      });
    },
  });
}

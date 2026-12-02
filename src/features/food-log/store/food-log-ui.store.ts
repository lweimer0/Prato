"use client";

import { create } from "zustand";
import type { FoodMeal } from "@/types/food-log";

type FoodLogUiState = {
  selectedMeal: FoodMeal;
  setSelectedMeal: (meal: FoodMeal) => void;
};

export const useFoodLogUiStore = create<FoodLogUiState>((set) => ({
  selectedMeal: "snack",
  setSelectedMeal: (selectedMeal) => set({ selectedMeal }),
}));

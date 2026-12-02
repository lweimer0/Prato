import type { FoodLogEntry } from "@/types/food-log";

export type DiaryNutritionTotals = {
  calories: number | null;
  proteinGrams: number | null;
  carbohydrateGrams: number | null;
  fatGrams: number | null;
};

export type DailyDiaryData = {
  date: string;
  entries: FoodLogEntry[];
  totals: DiaryNutritionTotals;
  entriesWithIncompleteNutrition: number;
};

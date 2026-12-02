import type { DailyDiaryData, DiaryNutritionTotals } from "@/types/diary";
import type { FoodLogEntry } from "@/types/food-log";

function sumKnownValues(values: Array<number | null>): number | null {
  const knownValues = values.filter(
    (value): value is number => value !== null,
  );
  if (knownValues.length === 0) return null;
  return knownValues.reduce((total, value) => total + value, 0);
}

export function summarizeDiaryDay(
  date: string,
  entries: FoodLogEntry[],
): DailyDiaryData {
  const diaryNutrients = [
    "calories",
    "proteinGrams",
    "carbohydrateGrams",
    "fatGrams",
  ] as const;
  const totals: DiaryNutritionTotals = {
    calories: sumKnownValues(entries.map((entry) => entry.nutrition.calories)),
    proteinGrams: sumKnownValues(
      entries.map((entry) => entry.nutrition.proteinGrams),
    ),
    carbohydrateGrams: sumKnownValues(
      entries.map((entry) => entry.nutrition.carbohydrateGrams),
    ),
    fatGrams: sumKnownValues(entries.map((entry) => entry.nutrition.fatGrams)),
  };

  return {
    date,
    entries,
    totals,
    entriesWithIncompleteNutrition: entries.filter((entry) =>
      diaryNutrients.some((nutrient) => entry.nutrition[nutrient] === null),
    ).length,
  };
}

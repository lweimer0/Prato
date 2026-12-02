import type { FoodLogEntry } from "@/types/food-log";
import type {
  TrackingNutrientKey,
  TrackingNutrientMetric,
} from "@/types/tracking";

const nutrients: Array<{
  key: TrackingNutrientKey;
  label: string;
  unit: TrackingNutrientMetric["unit"];
}> = [
  { key: "calories", label: "Energia", unit: "kcal" },
  { key: "proteinGrams", label: "Proteínas", unit: "g" },
  { key: "carbohydrateGrams", label: "Carboidratos", unit: "g" },
  { key: "fatGrams", label: "Gorduras", unit: "g" },
  { key: "fiberGrams", label: "Fibras", unit: "g" },
  { key: "sodiumMg", label: "Sódio", unit: "mg" },
  { key: "potassiumMg", label: "Potássio", unit: "mg" },
  { key: "calciumMg", label: "Cálcio", unit: "mg" },
  { key: "ironMg", label: "Ferro", unit: "mg" },
  { key: "vitaminCMg", label: "Vitamina C", unit: "mg" },
];

export function summarizeTrackingNutrition(
  entries: FoodLogEntry[],
): TrackingNutrientMetric[] {
  return nutrients.map((nutrient) => {
    const values = entries
      .map((entry) => entry.nutrition[nutrient.key])
      .filter((value): value is number => value !== null);

    return {
      ...nutrient,
      value:
        values.length === 0
          ? null
          : values.reduce((total, value) => total + value, 0),
      recordedEntries: values.length,
      totalEntries: entries.length,
    };
  });
}

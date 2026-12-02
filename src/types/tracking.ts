import type { Timestamp } from "firebase/firestore";

export type TrackingNutrientKey =
  | "calories"
  | "proteinGrams"
  | "carbohydrateGrams"
  | "fatGrams"
  | "fiberGrams"
  | "sodiumMg"
  | "potassiumMg"
  | "calciumMg"
  | "ironMg"
  | "vitaminCMg";

export type TrackingNutrientMetric = {
  key: TrackingNutrientKey;
  label: string;
  unit: "kcal" | "g" | "mg";
  value: number | null;
  recordedEntries: number;
  totalEntries: number;
};

export type WeightEntry = {
  date: string;
  weightKg: number;
  updatedAt: Timestamp;
};

export type WaterEntry = {
  id: string;
  date: string;
  amountMl: number;
  loggedAt: Timestamp;
};

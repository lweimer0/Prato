import type { Timestamp } from "firebase/firestore";

export type FoodSource = "open-food-facts" | "usda" | "gemini";

export type FoodMeal = "breakfast" | "lunch" | "dinner" | "snack";

export type FoodNutrition = {
  calories?: number;
  proteinGrams?: number;
  carbohydrateGrams?: number;
  fatGrams?: number;
  fiberGrams?: number;
  sodiumMg?: number;
  potassiumMg?: number;
  calciumMg?: number;
  ironMg?: number;
  vitaminCMg?: number;
};

export type FoodProduct = {
  id: string;
  name: string;
  brand?: string;
  barcode?: string;
  source: FoodSource;
  imageUrl?: string;
  servingDescription?: string;
  servingGrams?: number;
  nutritionPer100g: FoodNutrition;
};

export type FoodSearchResponse = {
  items: FoodProduct[];
  warnings: string[];
};

export type FoodLogEntryInput = {
  product: FoodProduct;
  quantityGrams: number;
  meal: FoodMeal;
};

export type FoodLogEntryWriteResult = {
  localDate: string;
};

export type FoodLogEntry = {
  id: string;
  product: Pick<FoodProduct, "id" | "name" | "source"> & {
    brand: string | null;
    barcode: string | null;
  };
  quantityGrams: number;
  meal: FoodMeal;
  nutrition: {
    calories: number | null;
    proteinGrams: number | null;
    carbohydrateGrams: number | null;
    fatGrams: number | null;
    fiberGrams: number | null;
    sodiumMg: number | null;
    potassiumMg: number | null;
    calciumMg: number | null;
    ironMg: number | null;
    vitaminCMg: number | null;
  };
  localDate: string;
  loggedAt: Timestamp;
};

export const foodMealLabels: Record<FoodMeal, string> = {
  breakfast: "Café da manhã",
  lunch: "Almoço",
  dinner: "Jantar",
  snack: "Lanche",
};


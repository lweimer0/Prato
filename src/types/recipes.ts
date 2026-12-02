import type { Timestamp } from "firebase/firestore";

export type RecipeCategory =
  | "breakfast"
  | "lunch"
  | "dinner"
  | "snack";

export type RecipeAccess = "free" | "premium";

export type RecipeIngredient = {
  name: string;
  quantity: number | null;
  unit: string;
};

export type RecipeNutrition = {
  caloriesKcal: number;
  proteinGrams: number;
  carbohydrateGrams: number;
  fatGrams: number;
  fiberGrams: number | null;
};

export type Recipe = {
  id: string;
  name: string;
  description: string;
  category: RecipeCategory;
  prepMinutes: number;
  servings: number;
  servingDescription: string;
  access: RecipeAccess;
  tags: string[];
  ingredients: RecipeIngredient[];
  instructions: string[];
  nutritionPerServing: RecipeNutrition | null;
};

export type RecipePreview = Omit<
  Recipe,
  "ingredients" | "instructions" | "nutritionPerServing"
>;

export type RecipeCategoryFilter = RecipeCategory | "all";

export type RecipeCatalogResult = {
  items: RecipePreview[];
  freeRecipeCount: number;
};

export type RecipePlanDay =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export type PlannedRecipe = {
  day: RecipePlanDay;
  meal: RecipeCategory;
  recipeId: string;
};

export type WeeklyRecipePlanInput = {
  weekStart: string;
  meals: PlannedRecipe[];
};

export type WeeklyRecipePlan = WeeklyRecipePlanInput & {
  updatedAt: Timestamp;
};

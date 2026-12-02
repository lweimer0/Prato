import {
  Timestamp,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { auth, db } from "@/services/firebase";
import { getCurrentUser } from "@/services/auth.service";
import { isValidDiaryDate } from "@/features/diary/date";
import { recipeCatalog, recipeCategoryLabels } from "@/features/recipes/recipe-catalog";
import type {
  PlannedRecipe,
  Recipe,
  RecipeCatalogResult,
  RecipeCategory,
  RecipeCategoryFilter,
  RecipePreview,
  RecipePlanDay,
  WeeklyRecipePlan,
  WeeklyRecipePlanInput,
} from "@/types/recipes";

const plannerPremiumMessage =
  "O planner semanal exige acesso Premium confirmado pelo serviço.";

const plannerDays: RecipePlanDay[] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getErrorCode(error: unknown): string {
  return typeof error === "object" && error !== null && "code" in error
    ? String(error.code)
    : "";
}

async function requireUser(expectedUid: string) {
  let user = auth.currentUser;
  if (!user) {
    try {
      user = await getCurrentUser();
    } catch {
      throw new Error("Não foi possível validar sua sessão. Entre novamente.");
    }
  }
  if (!user) throw new Error("Entre na sua conta para acessar o planner.");
  if (user.uid !== expectedUid) {
    throw new Error("Sua sessão mudou. Atualize a página e tente novamente.");
  }
  return user;
}

function firestoreErrorMessage(error: unknown, action: "read" | "write") {
  const code = getErrorCode(error);
  if (code.includes("permission-denied")) {
    return "Você não tem permissão para acessar este plano.";
  }
  if (code.includes("unauthenticated")) {
    return "Entre na sua conta para acessar o planner.";
  }
  if (code.includes("unavailable")) {
    return "O serviço está temporariamente indisponível. Tente novamente.";
  }
  if (error instanceof Error && !code) return error.message;
  return action === "read"
    ? "Não foi possível carregar o planner. Tente novamente."
    : "Não foi possível salvar o planner. Tente novamente.";
}

function isRecipeCategory(value: unknown): value is RecipeCategory {
  return (
    value === "breakfast" ||
    value === "lunch" ||
    value === "dinner" ||
    value === "snack"
  );
}

function isRecipePlanDay(value: unknown): value is RecipePlanDay {
  return plannerDays.some((day) => day === value);
}

function isMondayDate(value: string): boolean {
  if (!isValidDiaryDate(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).getDay() === 1;
}

function requirePlannerAccess(hasPremiumAccess: boolean) {
  if (!hasPremiumAccess) throw new Error(plannerPremiumMessage);
}

function normalizeSearch(value: string): string {
  return value
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

function validateWeeklyRecipePlan(value: unknown): WeeklyRecipePlanInput {
  if (
    !isRecord(value) ||
    typeof value.weekStart !== "string" ||
    !isMondayDate(value.weekStart) ||
    !Array.isArray(value.meals) ||
    value.meals.length > 28
  ) {
    throw new Error("A semana do planner ou a lista de refeições é inválida.");
  }

  const usedSlots = new Set<string>();
  const mealItems: unknown[] = value.meals;
  const meals = mealItems.map((item): PlannedRecipe => {
    if (
      !isRecord(item) ||
      !isRecipePlanDay(item.day) ||
      !isRecipeCategory(item.meal) ||
      typeof item.recipeId !== "string" ||
      !recipeCatalog.some((recipe) => recipe.id === item.recipeId)
    ) {
      throw new Error("O planner contém uma refeição ou receita inválida.");
    }

    const slot = `${item.day}:${item.meal}`;
    if (usedSlots.has(slot)) {
      throw new Error("Há mais de uma receita no mesmo horário do planner.");
    }
    usedSlots.add(slot);

    return {
      day: item.day,
      meal: item.meal,
      recipeId: item.recipeId,
    };
  });

  return { weekStart: value.weekStart, meals };
}

function mapWeeklyRecipePlan(
  expectedWeekStart: string,
  value: unknown,
): WeeklyRecipePlan {
  if (!isRecord(value) || !(value.updatedAt instanceof Timestamp)) {
    throw new Error("Os dados salvos do planner são inválidos.");
  }

  const plan = validateWeeklyRecipePlan(value);
  if (plan.weekStart !== expectedWeekStart) {
    throw new Error("A semana salva não corresponde à semana selecionada.");
  }
  return { ...plan, updatedAt: value.updatedAt };
}

export function getRecipeCatalog(
  search: string,
  category: RecipeCategoryFilter,
): RecipeCatalogResult {
  const normalizedSearch = normalizeSearch(search);
  const items = recipeCatalog
    .filter((recipe) => category === "all" || recipe.category === category)
    .filter((recipe) => {
      if (!normalizedSearch) return true;
      const searchableText = normalizeSearch([
        recipe.name,
        recipe.description,
        recipeCategoryLabels[recipe.category],
        ...recipe.tags,
        ...recipe.ingredients.map((ingredient) => ingredient.name),
      ].join(" "));
      return searchableText.includes(normalizedSearch);
    })
    .map((recipe): RecipePreview => {
      const {
        ingredients: _ingredients,
        instructions: _instructions,
        nutritionPerServing: _nutrition,
        ...preview
      } = recipe;
      return preview;
    });

  return {
    items,
    freeRecipeCount: recipeCatalog.filter((recipe) => recipe.access === "free")
      .length,
  };
}

export function getRecipeDetails(
  recipeId: string,
  hasPremiumAccess: boolean,
): Recipe | null {
  const recipe = recipeCatalog.find((item) => item.id === recipeId);
  if (recipe?.access === "premium" && !hasPremiumAccess) {
    throw new Error(
      "Esta receita exige acesso Premium confirmado pelo serviço.",
    );
  }
  return recipe ?? null;
}

export async function getWeeklyRecipePlan(
  weekStart: string,
  expectedUid: string,
  hasPremiumAccess: boolean,
): Promise<WeeklyRecipePlan | null> {
  requirePlannerAccess(hasPremiumAccess);
  if (!isMondayDate(weekStart)) {
    throw new Error("Selecione uma segunda-feira válida para a semana.");
  }
  const user = await requireUser(expectedUid);

  try {
    const snapshot = await getDoc(
      doc(db, "users", user.uid, "mealPlanner", weekStart),
    );
    if (!snapshot.exists()) return null;
    return mapWeeklyRecipePlan(
      weekStart,
      snapshot.data({ serverTimestamps: "estimate" }),
    );
  } catch (error) {
    throw new Error(firestoreErrorMessage(error, "read"));
  }
}

export async function saveWeeklyRecipePlan(
  input: WeeklyRecipePlanInput,
  expectedUid: string,
  hasPremiumAccess: boolean,
): Promise<void> {
  requirePlannerAccess(hasPremiumAccess);
  const plan = validateWeeklyRecipePlan(input);
  const user = await requireUser(expectedUid);

  try {
    await setDoc(
      doc(db, "users", user.uid, "mealPlanner", plan.weekStart),
      {
        ...plan,
        updatedAt: serverTimestamp(),
      },
    );
  } catch (error) {
    throw new Error(firestoreErrorMessage(error, "write"));
  }
}

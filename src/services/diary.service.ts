import {
  Timestamp,
  collection,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { auth, db } from "@/services/firebase";
import { getCurrentUser } from "@/services/auth.service";
import { isValidDiaryDate } from "@/features/diary/date";
import type {
  FoodLogEntry,
  FoodMeal,
  FoodSource,
} from "@/types/food-log";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFoodSource(value: unknown): value is FoodSource {
  return (
    value === "open-food-facts" ||
    value === "usda" ||
    value === "gemini"
  );
}

function isFoodMeal(value: unknown): value is FoodMeal {
  return (
    value === "breakfast" ||
    value === "lunch" ||
    value === "dinner" ||
    value === "snack"
  );
}

function readNutritionValue(
  value: unknown,
  optional = false,
): number | null {
  if (value === undefined && optional) return null;
  if (value === null) return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  throw new Error("Um registro do diário contém dados nutricionais inválidos.");
}

function mapFoodLogEntry(id: string, value: unknown): FoodLogEntry {
  if (
    !isRecord(value) ||
    !isRecord(value.product) ||
    !isRecord(value.nutrition) ||
    typeof value.product.id !== "string" ||
    typeof value.product.name !== "string" ||
    !isFoodSource(value.product.source) ||
    (value.product.brand !== null &&
      typeof value.product.brand !== "string") ||
    (value.product.barcode !== null &&
      typeof value.product.barcode !== "string") ||
    typeof value.quantityGrams !== "number" ||
    !Number.isFinite(value.quantityGrams) ||
    !isFoodMeal(value.meal) ||
    typeof value.localDate !== "string" ||
    !(value.loggedAt instanceof Timestamp)
  ) {
    throw new Error("Um registro do diário contém dados inválidos.");
  }

  return {
    id,
    product: {
      id: value.product.id,
      name: value.product.name,
      brand: value.product.brand,
      barcode: value.product.barcode,
      source: value.product.source,
    },
    quantityGrams: value.quantityGrams,
    meal: value.meal,
    nutrition: {
      calories: readNutritionValue(value.nutrition.calories),
      proteinGrams: readNutritionValue(value.nutrition.proteinGrams),
      carbohydrateGrams: readNutritionValue(
        value.nutrition.carbohydrateGrams,
      ),
      fatGrams: readNutritionValue(value.nutrition.fatGrams),
      fiberGrams: readNutritionValue(value.nutrition.fiberGrams, true),
      sodiumMg: readNutritionValue(value.nutrition.sodiumMg, true),
      potassiumMg: readNutritionValue(value.nutrition.potassiumMg, true),
      calciumMg: readNutritionValue(value.nutrition.calciumMg, true),
      ironMg: readNutritionValue(value.nutrition.ironMg, true),
      vitaminCMg: readNutritionValue(value.nutrition.vitaminCMg, true),
    },
    localDate: value.localDate,
    loggedAt: value.loggedAt,
  };
}

function firestoreErrorMessage(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";

  const messages: Record<string, string> = {
    "permission-denied": "Você não tem permissão para ver este diário.",
    unavailable: "O diário está temporariamente indisponível. Tente novamente.",
    unauthenticated: "Entre na sua conta para ver seu diário.",
  };

  if (messages[code]) return messages[code];
  if (
    error instanceof Error &&
    error.message.startsWith("Um registro do diário")
  ) {
    return error.message;
  }
  return "Não foi possível carregar o diário. Tente novamente.";
}

export async function getDailyFoodEntries(
  date: string,
  expectedUid: string,
): Promise<FoodLogEntry[]> {
  if (!isValidDiaryDate(date)) {
    throw new Error("A data selecionada não é válida.");
  }

  let user = auth.currentUser;
  if (!user) {
    try {
      user = await getCurrentUser();
    } catch {
      throw new Error("Não foi possível validar sua sessão. Entre novamente.");
    }
  }
  if (!user) {
    throw new Error("Entre na sua conta para ver seu diário.");
  }
  if (user.uid !== expectedUid) {
    throw new Error("Sua sessão mudou. Atualize a página e tente novamente.");
  }

  try {
    const entriesQuery = query(
      collection(db, "users", user.uid, "foodLog"),
      where("localDate", "==", date),
    );
    const snapshot = await getDocs(entriesQuery);
    return snapshot.docs
      .map((document) => mapFoodLogEntry(document.id, document.data({
        serverTimestamps: "estimate",
      })))
      .sort((left, right) => left.loggedAt.toMillis() - right.loggedAt.toMillis());
  } catch (error) {
    throw new Error(firestoreErrorMessage(error));
  }
}

import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { auth, db } from "@/services/firebase";
import { getCurrentUser } from "@/services/auth.service";
import type {
  FoodLogEntryInput,
  FoodLogEntryWriteResult,
} from "@/types/food-log";

function getFirestoreErrorMessage(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";

  const messages: Record<string, string> = {
    "permission-denied":
      "Sua conta não tem permissão para salvar este registro.",
    "unavailable":
      "O serviço está temporariamente indisponível. Tente novamente.",
    "unauthenticated": "Entre na sua conta para registrar um alimento.",
  };

  return (
    messages[code] ??
    "Não foi possível salvar o alimento. Tente novamente."
  );
}

export async function addFoodLogEntry(
  entry: FoodLogEntryInput,
): Promise<FoodLogEntryWriteResult> {
  let user = auth.currentUser;
  if (!user) {
    try {
      user = await getCurrentUser();
    } catch {
      throw new Error("Não foi possível validar sua sessão. Entre novamente.");
    }
  }
  if (!user) {
    throw new Error("Entre na sua conta para registrar um alimento.");
  }
  if (
    !Number.isFinite(entry.quantityGrams) ||
    entry.quantityGrams <= 0 ||
    entry.quantityGrams > 5000
  ) {
    throw new Error("Informe uma quantidade válida em gramas.");
  }

  const amountRatio = entry.quantityGrams / 100;
  const scale = (value: number | undefined) =>
    value === undefined ? null : value * amountRatio;
  const nutrition = {
    calories: scale(entry.product.nutritionPer100g.calories),
    proteinGrams: scale(entry.product.nutritionPer100g.proteinGrams),
    carbohydrateGrams: scale(
      entry.product.nutritionPer100g.carbohydrateGrams,
    ),
    fatGrams: scale(entry.product.nutritionPer100g.fatGrams),
    fiberGrams: scale(entry.product.nutritionPer100g.fiberGrams),
    sodiumMg: scale(entry.product.nutritionPer100g.sodiumMg),
    potassiumMg: scale(entry.product.nutritionPer100g.potassiumMg),
    calciumMg: scale(entry.product.nutritionPer100g.calciumMg),
    ironMg: scale(entry.product.nutritionPer100g.ironMg),
    vitaminCMg: scale(entry.product.nutritionPer100g.vitaminCMg),
  };

  const now = new Date();
  const localDate = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");

  try {
    await addDoc(collection(db, "users", user.uid, "foodLog"), {
      product: {
        id: entry.product.id,
        name: entry.product.name,
        brand: entry.product.brand ?? null,
        barcode: entry.product.barcode ?? null,
        source: entry.product.source,
      },
      quantityGrams: entry.quantityGrams,
      meal: entry.meal,
      nutrition,
      localDate,
      loggedAt: serverTimestamp(),
    });
    return { localDate };
  } catch (error) {
    throw new Error(getFirestoreErrorMessage(error));
  }
}

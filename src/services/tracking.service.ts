import {
  Timestamp,
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import { auth, db } from "@/services/firebase";
import { getCurrentUser } from "@/services/auth.service";
import { isValidDiaryDate } from "@/features/diary/date";
import type { WeightEntry, WaterEntry } from "@/types/tracking";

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
  if (!user) throw new Error("Entre na sua conta para usar o acompanhamento.");
  if (user.uid !== expectedUid) {
    throw new Error("Sua sessão mudou. Atualize a página e tente novamente.");
  }
  return user;
}

function firestoreErrorMessage(error: unknown, action: "read" | "write") {
  const code = getErrorCode(error);
  const messages: Record<string, string> = {
    "permission-denied": "Você não tem permissão para acessar estes dados.",
    unavailable: "O serviço está temporariamente indisponível. Tente novamente.",
    unauthenticated: "Entre na sua conta para usar o acompanhamento.",
  };
  if (messages[code]) return messages[code];
  if (
    error instanceof Error &&
    error.message.startsWith("Um registro de")
  ) {
    return error.message;
  }
  return action === "read"
    ? "Não foi possível carregar o acompanhamento. Tente novamente."
    : "Não foi possível salvar o registro. Tente novamente.";
}

function validateDateRange(startDate: string, endDate: string) {
  if (
    !isValidDiaryDate(startDate) ||
    !isValidDiaryDate(endDate) ||
    startDate > endDate
  ) {
    throw new Error("O período selecionado não é válido.");
  }
}

function mapWeightEntry(date: string, value: unknown): WeightEntry {
  if (
    !isRecord(value) ||
    value.localDate !== date ||
    !isValidDiaryDate(date) ||
    typeof value.weightKg !== "number" ||
    !Number.isFinite(value.weightKg) ||
    value.weightKg <= 0 ||
    value.weightKg > 1000 ||
    !(value.updatedAt instanceof Timestamp)
  ) {
    throw new Error("Um registro de peso contém dados inválidos.");
  }
  return {
    date,
    weightKg: value.weightKg,
    updatedAt: value.updatedAt,
  };
}

function mapWaterEntry(
  id: string,
  value: unknown,
  expectedDate: string,
): WaterEntry {
  if (
    !isRecord(value) ||
    value.localDate !== expectedDate ||
    !isValidDiaryDate(expectedDate) ||
    typeof value.amountMl !== "number" ||
    !Number.isFinite(value.amountMl) ||
    value.amountMl <= 0 ||
    value.amountMl > 5000 ||
    !(value.loggedAt instanceof Timestamp)
  ) {
    throw new Error("Um registro de água contém dados inválidos.");
  }
  return {
    id,
    date: expectedDate,
    amountMl: value.amountMl,
    loggedAt: value.loggedAt,
  };
}

export async function getWeightEntries(
  startDate: string,
  endDate: string,
  expectedUid: string,
): Promise<WeightEntry[]> {
  validateDateRange(startDate, endDate);
  const user = await requireUser(expectedUid);

  try {
    const entriesQuery = query(
      collection(db, "users", user.uid, "weightLog"),
      where("localDate", ">=", startDate),
      where("localDate", "<=", endDate),
    );
    const snapshot = await getDocs(entriesQuery);
    return snapshot.docs
      .map((document) =>
        mapWeightEntry(
          document.id,
          document.data({ serverTimestamps: "estimate" }),
        ),
      )
      .sort((left, right) => left.date.localeCompare(right.date));
  } catch (error) {
    throw new Error(firestoreErrorMessage(error, "read"));
  }
}

export async function saveWeightEntry(
  date: string,
  weightKg: number,
  expectedUid: string,
): Promise<void> {
  if (!isValidDiaryDate(date)) {
    throw new Error("A data selecionada não é válida.");
  }
  if (!Number.isFinite(weightKg) || weightKg <= 0 || weightKg > 1000) {
    throw new Error("Informe um peso válido em quilogramas.");
  }
  const user = await requireUser(expectedUid);

  try {
    await setDoc(doc(db, "users", user.uid, "weightLog", date), {
      localDate: date,
      weightKg,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    throw new Error(firestoreErrorMessage(error, "write"));
  }
}

export async function getWaterEntries(
  date: string,
  expectedUid: string,
): Promise<WaterEntry[]> {
  if (!isValidDiaryDate(date)) {
    throw new Error("A data selecionada não é válida.");
  }
  const user = await requireUser(expectedUid);

  try {
    const entriesQuery = query(
      collection(db, "users", user.uid, "waterLog"),
      where("localDate", "==", date),
    );
    const snapshot = await getDocs(entriesQuery);
    return snapshot.docs
      .map((document) =>
        mapWaterEntry(
          document.id,
          document.data({ serverTimestamps: "estimate" }),
          date,
        ),
      )
      .sort((left, right) => left.loggedAt.toMillis() - right.loggedAt.toMillis());
  } catch (error) {
    throw new Error(firestoreErrorMessage(error, "read"));
  }
}

export async function addWaterEntry(
  date: string,
  amountMl: number,
  expectedUid: string,
): Promise<void> {
  if (!isValidDiaryDate(date)) {
    throw new Error("A data selecionada não é válida.");
  }
  if (!Number.isFinite(amountMl) || amountMl <= 0 || amountMl > 5000) {
    throw new Error("Informe uma quantidade de água válida em mililitros.");
  }
  const user = await requireUser(expectedUid);

  try {
    await addDoc(collection(db, "users", user.uid, "waterLog"), {
      localDate: date,
      amountMl,
      loggedAt: serverTimestamp(),
    });
  } catch (error) {
    throw new Error(firestoreErrorMessage(error, "write"));
  }
}

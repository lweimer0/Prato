import {
  Timestamp,
  collection,
  doc,
  getDocs,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "@/services/firebase";
import { getCurrentUser } from "@/services/auth.service";
import { getDailyFoodEntries } from "@/services/diary.service";
import { isValidDiaryDate } from "@/features/diary/date";
import type {
  GamificationAwardResult,
  GamificationDayRecord,
} from "@/types/gamification";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function requireGamificationUser(expectedUid: string) {
  let user = auth.currentUser;
  if (!user) {
    try {
      user = await getCurrentUser();
    } catch {
      throw new Error("Não foi possível validar sua sessão. Entre novamente.");
    }
  }
  if (!user) {
    throw new Error("Entre na sua conta para acessar a gamificação.");
  }
  if (user.uid !== expectedUid) {
    throw new Error("Sua sessão mudou. Atualize a página e tente novamente.");
  }
  try {
    await user.getIdToken(true);
  } catch {
    throw new Error("Não foi possível atualizar sua sessão. Entre novamente.");
  }
  return user;
}

function firestoreErrorMessage(error: unknown, action: "read" | "write") {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";
  const messages: Record<string, string> = {
    "permission-denied":
      "O acesso Premium não está liberado para esta sessão. Atualize sua conta e tente novamente.",
    unavailable:
      "A gamificação está temporariamente indisponível. Tente novamente.",
    unauthenticated: "Entre na sua conta para acessar a gamificação.",
  };
  if (messages[code]) return messages[code];
  if (
    error instanceof Error &&
    (error.message.startsWith("Um registro de progresso") ||
      error.message.startsWith("Não foi possível") ||
      error.message.startsWith("Entre na sua conta") ||
      error.message.startsWith("Sua sessão mudou"))
  ) {
    return error.message;
  }
  return action === "read"
    ? "Não foi possível carregar seu progresso. Tente novamente."
    : "Não foi possível registrar seu progresso. Tente novamente.";
}

function mapDayRecord(
  id: string,
  value: unknown,
): GamificationDayRecord {
  if (
    !isRecord(value) ||
    value.date !== id ||
    !isValidDiaryDate(id) ||
    value.points !== 10 ||
    value.source !== "food_diary" ||
    !(value.createdAt instanceof Timestamp)
  ) {
    throw new Error("Um registro de progresso contém dados inválidos.");
  }
  return { date: id, points: 10, source: "food_diary" };
}

export async function getGamificationRecords(
  expectedUid: string,
): Promise<GamificationDayRecord[]> {
  const user = await requireGamificationUser(expectedUid);
  try {
    const snapshot = await getDocs(
      collection(db, "users", user.uid, "gamificationDays"),
    );
    return snapshot.docs
      .map((document) =>
        mapDayRecord(
          document.id,
          document.data({ serverTimestamps: "estimate" }),
        ),
      )
      .sort((left, right) => left.date.localeCompare(right.date));
  } catch (error) {
    throw new Error(firestoreErrorMessage(error, "read"));
  }
}

export async function awardDiaryDay(
  date: string,
  expectedUid: string,
): Promise<GamificationAwardResult> {
  if (!isValidDiaryDate(date)) {
    throw new Error("A data do registro não é válida.");
  }

  const diaryEntries = await getDailyFoodEntries(date, expectedUid);
  if (diaryEntries.length === 0) {
    return { awarded: false, hasDiaryEntries: false };
  }

  const user = await requireGamificationUser(expectedUid);
  const dayReference = doc(
    db,
    "users",
    user.uid,
    "gamificationDays",
    date,
  );
  try {
    const awarded = await runTransaction(db, async (transaction) => {
      const existing = await transaction.get(dayReference);
      if (existing.exists()) return false;
      transaction.set(dayReference, {
        date,
        points: 10,
        source: "food_diary",
        createdAt: serverTimestamp(),
      });
      return true;
    });
    return { awarded, hasDiaryEntries: true };
  } catch (error) {
    throw new Error(firestoreErrorMessage(error, "write"));
  }
}

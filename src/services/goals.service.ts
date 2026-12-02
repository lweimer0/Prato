import {
  Timestamp,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { auth, db } from "@/services/firebase";
import { getCurrentUser } from "@/services/auth.service";
import { activityLevelOptions, calculateGoalPlan } from "@/features/goals/calculations";
import type {
  ActivityLevel,
  CalculationSex,
  GoalDirection,
  GoalInput,
  GoalProfile,
  GoalTargetInput,
  UserGoalPlan,
} from "@/types/goals";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isActivityLevel(value: unknown): value is ActivityLevel {
  return activityLevelOptions.some((option) => option.value === value);
}

function isCalculationSex(value: unknown): value is CalculationSex {
  return value === "male" || value === "female";
}

function isGoalDirection(value: unknown): value is GoalDirection {
  return value === "maintain" || value === "lose" || value === "gain";
}

function readNumber(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error("Os dados salvos do perfil ou das metas são inválidos.");
  }
  return value;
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
  if (!user) throw new Error("Entre na sua conta para acessar suas metas.");
  if (user.uid !== expectedUid) {
    throw new Error("Sua sessão mudou. Atualize a página e tente novamente.");
  }
  return user;
}

function firestoreErrorMessage(error: unknown, action: "read" | "write") {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";
  const messages: Record<string, string> = {
    "permission-denied": "Você não tem permissão para acessar estas metas.",
    unavailable: "O serviço está temporariamente indisponível. Tente novamente.",
    unauthenticated: "Entre na sua conta para acessar suas metas.",
  };
  if (messages[code]) return messages[code];
  if (
    error instanceof Error &&
    (error.message.startsWith("Os dados salvos") ||
      error.message.startsWith("Confira ") ||
      error.message.startsWith("Selecione ") ||
      error.message.startsWith("Informe ") ||
      error.message.startsWith("As metas de macros") ||
      error.message.startsWith("A meta opcional") ||
      error.message.startsWith("Para reduzir") ||
      error.message.startsWith("Para aumentar") ||
      error.message.startsWith("Não foi possível calcular"))
  ) {
    return error.message;
  }
  return action === "read"
    ? "Não foi possível carregar seu perfil e suas metas. Tente novamente."
    : "Não foi possível salvar seu perfil e suas metas. Tente novamente.";
}

function mapGoalPlan(value: unknown): UserGoalPlan {
  if (
    !isRecord(value) ||
    !isRecord(value.profile) ||
    !isRecord(value.target) ||
    !(value.updatedAt instanceof Timestamp) ||
    !isCalculationSex(value.profile.calculationSex) ||
    !isActivityLevel(value.profile.activityLevel) ||
    !isGoalDirection(value.target.direction)
  ) {
    throw new Error("Os dados salvos do perfil ou das metas são inválidos.");
  }

  const profile: GoalProfile = {
    calculationSex: value.profile.calculationSex,
    ageYears: readNumber(value.profile.ageYears),
    heightCm: readNumber(value.profile.heightCm),
    weightKg: readNumber(value.profile.weightKg),
    activityLevel: value.profile.activityLevel,
  };
  const target: GoalTargetInput = {
    direction: value.target.direction,
    dailyCaloriesKcal: readNumber(value.target.dailyCaloriesKcal),
    proteinPercent: readNumber(value.target.proteinPercent),
    carbohydratePercent: readNumber(value.target.carbohydratePercent),
    fatPercent: readNumber(value.target.fatPercent),
    fiberTargetGrams:
      value.target.fiberTargetGrams === null
        ? null
        : readNumber(value.target.fiberTargetGrams),
  };

  return {
    ...calculateGoalPlan({ profile, target }),
    updatedAt: value.updatedAt,
  };
}

export async function getUserGoalPlan(
  expectedUid: string,
): Promise<UserGoalPlan | null> {
  const user = await requireUser(expectedUid);
  try {
    const snapshot = await getDoc(
      doc(db, "users", user.uid, "goals", "current"),
    );
    if (!snapshot.exists()) return null;
    return mapGoalPlan(
      snapshot.data({ serverTimestamps: "estimate" }),
    );
  } catch (error) {
    throw new Error(firestoreErrorMessage(error, "read"));
  }
}

export async function saveUserGoalPlan(
  input: GoalInput,
  expectedUid: string,
): Promise<void> {
  const calculated = calculateGoalPlan(input);
  const user = await requireUser(expectedUid);
  try {
    await setDoc(doc(db, "users", user.uid, "goals", "current"), {
      profile: calculated.profile,
      target: input.target,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    throw new Error(firestoreErrorMessage(error, "write"));
  }
}

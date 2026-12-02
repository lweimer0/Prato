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
import type {
  FitbitDailyMetrics,
  WorkoutDailyLog,
  WorkoutMetricInput,
  WorkoutMetricSource,
} from "@/types/workout";

const metricLimits = {
  steps: 200_000,
  caloriesBurnedKcal: 50_000,
  sleepMinutes: 1_440,
} as const;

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
  if (!user) throw new Error("Entre na sua conta para usar o módulo de treino.");
  if (user.uid !== expectedUid) {
    throw new Error("Sua sessão mudou. Atualize a página e tente novamente.");
  }
  return user;
}

function firestoreErrorMessage(error: unknown, action: "read" | "write") {
  const code = getErrorCode(error);
  const messages: Record<string, string> = {
    "permission-denied": "Você não tem permissão para acessar estes registros.",
    unavailable: "O serviço está temporariamente indisponível. Tente novamente.",
    unauthenticated: "Entre na sua conta para usar o módulo de treino.",
  };
  if (messages[code]) return messages[code];
  if (error instanceof Error && !code) return error.message;
  return action === "read"
    ? "Não foi possível carregar os registros. Tente novamente."
    : "Não foi possível salvar os registros. Tente novamente.";
}

function validateDate(localDate: string) {
  if (!isValidDiaryDate(localDate)) {
    throw new Error("A data selecionada não é válida.");
  }
}

function validateMetric(
  metric: keyof typeof metricLimits,
  value: unknown,
): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > metricLimits[metric] ||
    (metric !== "caloriesBurnedKcal" && !Number.isInteger(value))
  ) {
    throw new Error("Um valor informado está fora do intervalo permitido.");
  }
  return value;
}

function readMetricSource(value: unknown): WorkoutMetricSource | null {
  if (value === "manual" || value === "fitbit") return value;
  if (value === null || value === undefined) return null;
  throw new Error("A origem de um registro é inválida.");
}

function readMetric(
  value: unknown,
  source: WorkoutMetricSource | null,
  metric: keyof typeof metricLimits,
): number | null {
  if ((value === null || value === undefined) && source === null) return null;
  if (source === null) throw new Error("Um registro não tem origem válida.");
  return validateMetric(metric, value);
}

function mapWorkoutLog(localDate: string, value: unknown): WorkoutDailyLog {
  if (
    !isRecord(value) ||
    value.localDate !== localDate ||
    !(value.updatedAt instanceof Timestamp)
  ) {
    throw new Error("O registro diário de treino contém dados inválidos.");
  }

  const stepsSource = readMetricSource(value.stepsSource);
  const caloriesSource = readMetricSource(value.caloriesSource);
  const sleepSource = readMetricSource(value.sleepSource);

  return {
    localDate,
    steps: readMetric(value.steps, stepsSource, "steps"),
    stepsSource,
    caloriesBurnedKcal: readMetric(
      value.caloriesBurnedKcal,
      caloriesSource,
      "caloriesBurnedKcal",
    ),
    caloriesSource,
    sleepMinutes: readMetric(value.sleepMinutes, sleepSource, "sleepMinutes"),
    sleepSource,
    updatedAt: value.updatedAt,
  };
}

function getWorkoutLogRef(uid: string, localDate: string) {
  return doc(db, "users", uid, "workoutLog", localDate);
}

export async function getWorkoutLog(
  localDate: string,
  expectedUid: string,
): Promise<WorkoutDailyLog | null> {
  validateDate(localDate);
  const user = await requireUser(expectedUid);

  try {
    const snapshot = await getDoc(getWorkoutLogRef(user.uid, localDate));
    if (!snapshot.exists()) return null;
    return mapWorkoutLog(
      localDate,
      snapshot.data({ serverTimestamps: "estimate" }),
    );
  } catch (error) {
    throw new Error(firestoreErrorMessage(error, "read"));
  }
}

function validateManualInput(input: WorkoutMetricInput) {
  const hasValue =
    input.steps !== undefined ||
    input.caloriesBurnedKcal !== undefined ||
    input.sleepMinutes !== undefined;
  if (!hasValue) {
    throw new Error("Informe ao menos um dado para salvar.");
  }

  if (input.steps !== undefined) validateMetric("steps", input.steps);
  if (input.caloriesBurnedKcal !== undefined) {
    validateMetric("caloriesBurnedKcal", input.caloriesBurnedKcal);
  }
  if (input.sleepMinutes !== undefined) {
    validateMetric("sleepMinutes", input.sleepMinutes);
  }
}

export async function saveManualWorkoutLog(
  localDate: string,
  input: WorkoutMetricInput,
  expectedUid: string,
): Promise<void> {
  validateDate(localDate);
  validateManualInput(input);
  const user = await requireUser(expectedUid);
  const reference = getWorkoutLogRef(user.uid, localDate);

  try {
    const next = {
      localDate,
      ...(input.steps !== undefined && {
        steps: input.steps,
        stepsSource: "manual" as const,
      }),
      ...(input.caloriesBurnedKcal !== undefined && {
        caloriesBurnedKcal: input.caloriesBurnedKcal,
        caloriesSource: "manual" as const,
      }),
      ...(input.sleepMinutes !== undefined && {
        sleepMinutes: input.sleepMinutes,
        sleepSource: "manual" as const,
      }),
      updatedAt: serverTimestamp(),
    };
    await setDoc(reference, next, { merge: true });
  } catch (error) {
    throw new Error(firestoreErrorMessage(error, "write"));
  }
}

export async function saveFitbitWorkoutLog(
  metrics: FitbitDailyMetrics,
  expectedUid: string,
): Promise<void> {
  validateDate(metrics.localDate);
  if (
    metrics.steps === null &&
    metrics.caloriesBurnedKcal === null &&
    metrics.sleepMinutes === null
  ) {
    throw new Error("O Fitbit não forneceu dados para esta data.");
  }
  if (metrics.steps !== null) validateMetric("steps", metrics.steps);
  if (metrics.caloriesBurnedKcal !== null) {
    validateMetric("caloriesBurnedKcal", metrics.caloriesBurnedKcal);
  }
  if (metrics.sleepMinutes !== null) {
    validateMetric("sleepMinutes", metrics.sleepMinutes);
  }

  const user = await requireUser(expectedUid);
  const reference = getWorkoutLogRef(user.uid, metrics.localDate);

  try {
    const next = {
      localDate: metrics.localDate,
      ...(metrics.steps !== null && {
        steps: metrics.steps,
        stepsSource: "fitbit" as const,
      }),
      ...(metrics.caloriesBurnedKcal !== null && {
        caloriesBurnedKcal: metrics.caloriesBurnedKcal,
        caloriesSource: "fitbit" as const,
      }),
      ...(metrics.sleepMinutes !== null && {
        sleepMinutes: metrics.sleepMinutes,
        sleepSource: "fitbit" as const,
      }),
      updatedAt: serverTimestamp(),
    };
    await setDoc(reference, next, { merge: true });
  } catch (error) {
    throw new Error(firestoreErrorMessage(error, "write"));
  }
}

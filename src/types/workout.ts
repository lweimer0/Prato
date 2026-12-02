import type { Timestamp } from "firebase/firestore";

export type WorkoutMetricSource = "manual" | "fitbit";

export type WorkoutDailyLog = {
  localDate: string;
  steps: number | null;
  stepsSource: WorkoutMetricSource | null;
  caloriesBurnedKcal: number | null;
  caloriesSource: WorkoutMetricSource | null;
  sleepMinutes: number | null;
  sleepSource: WorkoutMetricSource | null;
  updatedAt: Timestamp;
};

export type WorkoutMetricInput = {
  steps?: number;
  caloriesBurnedKcal?: number;
  sleepMinutes?: number;
};

export type FitbitScope = "activity" | "sleep";

export type FitbitDailyMetrics = {
  localDate: string;
  steps: number | null;
  caloriesBurnedKcal: number | null;
  sleepMinutes: number | null;
  unavailableScopes: FitbitScope[];
};

export type FitbitConnectionStatus = {
  configured: boolean;
  connected: boolean;
  scopes: FitbitScope[];
  message?: string;
};

export type WorkoutRoutinePreview = {
  id: string;
  title: string;
  summary: string;
  durationMinutes: number;
  access: "premium";
};

export type WorkoutRoutine = WorkoutRoutinePreview & {
  steps: string[];
};

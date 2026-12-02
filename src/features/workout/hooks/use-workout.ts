"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useAuthUser } from "@/features/auth/hooks/use-auth";
import {
  getWorkoutLog,
  saveFitbitWorkoutLog,
  saveManualWorkoutLog,
} from "@/services/workout.service";
import type {
  FitbitConnectionStatus,
  FitbitDailyMetrics,
  FitbitScope,
  WorkoutMetricInput,
} from "@/types/workout";

type FitbitApiError = {
  code?: string;
  message?: string;
};

async function requestFitbitApi<T>(
  path: string,
  user: NonNullable<ReturnType<typeof useAuthUser>["data"]>,
  method: "GET" | "POST" = "GET",
): Promise<T> {
  const idToken = await user.getIdToken();
  const response = await fetch(path, {
    method,
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
    cache: "no-store",
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = body as FitbitApiError | null;
    throw new Error(
      typeof error?.message === "string"
        ? error.message
        : "Não foi possível concluir a solicitação Fitbit. Tente novamente.",
    );
  }
  return body as T;
}

function isFitbitScope(value: unknown): value is FitbitScope {
  return value === "activity" || value === "sleep";
}

function isOptionalMetric(value: unknown): value is number | null {
  return (
    value === null ||
    (typeof value === "number" && Number.isFinite(value) && value >= 0)
  );
}

function parseFitbitMetrics(
  value: unknown,
  expectedDate: string,
): FitbitDailyMetrics {
  if (
    typeof value !== "object" ||
    value === null ||
    !("localDate" in value) ||
    typeof value.localDate !== "string" ||
    value.localDate !== expectedDate ||
    !("steps" in value) ||
    !isOptionalMetric(value.steps) ||
    !("caloriesBurnedKcal" in value) ||
    !isOptionalMetric(value.caloriesBurnedKcal) ||
    !("sleepMinutes" in value) ||
    !isOptionalMetric(value.sleepMinutes) ||
    !("unavailableScopes" in value) ||
    !Array.isArray(value.unavailableScopes) ||
    !value.unavailableScopes.every(isFitbitScope)
  ) {
    throw new Error("O Fitbit retornou dados em um formato inesperado.");
  }

  return {
    localDate: value.localDate,
    steps: value.steps,
    caloriesBurnedKcal: value.caloriesBurnedKcal,
    sleepMinutes: value.sleepMinutes,
    unavailableScopes: value.unavailableScopes,
  };
}

export function useWorkoutLog(localDate: string) {
  const authSession = useAuthUser();
  const uid = authSession.data?.uid;
  const logQuery = useQuery({
    queryKey: ["workout", "daily-log", uid ?? null, localDate],
    queryFn: () => {
      if (!uid) throw new Error("Entre na sua conta para ver os registros.");
      return getWorkoutLog(localDate, uid);
    },
    enabled: Boolean(uid && localDate),
  });
  return { authSession, logQuery };
}

export function useFitbitStatus() {
  const authSession = useAuthUser();
  const uid = authSession.data?.uid;
  const statusQuery = useQuery({
    queryKey: ["workout", "fitbit-status", uid ?? null],
    queryFn: () => {
      if (!authSession.data) {
        throw new Error("Entre na sua conta para consultar a conexão Fitbit.");
      }
      return requestFitbitApi<FitbitConnectionStatus>(
        "/api/workout/fitbit/status",
        authSession.data,
      );
    },
    enabled: Boolean(uid),
    staleTime: 30_000,
  });
  return { authSession, statusQuery };
}

export function useConnectFitbit() {
  const authSession = useAuthUser();
  return useMutation({
    mutationFn: () => {
      if (!authSession.data) {
        throw new Error("Entre na sua conta para conectar o Fitbit.");
      }
      return requestFitbitApi<{ authorizationUrl: string }>(
        "/api/workout/fitbit/connect",
        authSession.data,
        "POST",
      );
    },
  });
}

export function useDisconnectFitbit() {
  const authSession = useAuthUser();
  const queryClient = useQueryClient();
  const uid = authSession.data?.uid;
  return useMutation({
    mutationFn: () => {
      if (!authSession.data) {
        throw new Error("Entre na sua conta para remover a conexão Fitbit.");
      }
      return requestFitbitApi<{ disconnected: boolean }>(
        "/api/workout/fitbit/disconnect",
        authSession.data,
        "POST",
      );
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["workout", "fitbit-status", uid ?? null],
      }),
  });
}

export function useSaveManualWorkoutLog(localDate: string) {
  const authSession = useAuthUser();
  const queryClient = useQueryClient();
  const uid = authSession.data?.uid;

  return useMutation({
    mutationFn: (input: WorkoutMetricInput) => {
      if (!uid) throw new Error("Entre na sua conta para salvar os registros.");
      return saveManualWorkoutLog(localDate, input, uid);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["workout", "daily-log", uid ?? null, localDate],
      }),
  });
}

export function useSyncFitbitWorkoutLog(localDate: string) {
  const authSession = useAuthUser();
  const queryClient = useQueryClient();
  const uid = authSession.data?.uid;

  return useMutation({
    mutationFn: async () => {
      if (!uid || !authSession.data) {
        throw new Error("Entre na sua conta para sincronizar o Fitbit.");
      }
      const response = await requestFitbitApi<unknown>(
        `/api/workout/fitbit/data?date=${encodeURIComponent(localDate)}`,
        authSession.data,
      );
      const metrics = parseFitbitMetrics(response, localDate);
      if (
        metrics.steps !== null ||
        metrics.caloriesBurnedKcal !== null ||
        metrics.sleepMinutes !== null
      ) {
        await saveFitbitWorkoutLog(metrics, uid);
      }
      return metrics;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["workout", "daily-log", uid ?? null, localDate],
      }),
  });
}

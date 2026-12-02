"use client";

import { useMutation } from "@tanstack/react-query";
import { getCurrentUser } from "@/services/auth.service";
import type { FoodSearchResponse } from "@/types/food-log";

function isFoodSearchResponse(value: unknown): value is FoodSearchResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    "items" in value &&
    Array.isArray(value.items) &&
    "warnings" in value &&
    Array.isArray(value.warnings)
  );
}

function getApiErrorMessage(value: unknown): string | undefined {
  if (
    typeof value === "object" &&
    value !== null &&
    "message" in value &&
    typeof value.message === "string"
  ) {
    return value.message;
  }
}

async function analyzeFoodPhoto(image: File): Promise<FoodSearchResponse> {
  let user: Awaited<ReturnType<typeof getCurrentUser>>;
  try {
    user = await getCurrentUser();
  } catch {
    throw new Error("Não foi possível validar sua sessão. Entre novamente.");
  }
  if (!user) {
    throw new Error("Entre na sua conta para analisar uma foto.");
  }

  const formData = new FormData();
  formData.append("image", image);
  let token: string;
  try {
    token = await user.getIdToken();
  } catch {
    throw new Error("Não foi possível validar sua sessão. Entre novamente.");
  }
  let response: Response;
  try {
    response = await fetch("/api/food-log/analyze", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
  } catch {
    throw new Error("Não foi possível enviar a foto. Verifique sua internet.");
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error("O serviço de análise retornou uma resposta inválida.");
  }
  if (!response.ok) {
    throw new Error(
      getApiErrorMessage(body) ??
        "Não foi possível analisar a foto. Tente novamente.",
    );
  }
  if (!isFoodSearchResponse(body)) {
    throw new Error("O serviço de análise retornou uma resposta inválida.");
  }
  return body;
}

export function useFoodAnalysis() {
  return useMutation({ mutationFn: analyzeFoodPhoto });
}

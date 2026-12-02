"use client";

import { useQuery } from "@tanstack/react-query";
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

async function fetchFoodSearch(query: string, barcode?: string) {
  let user: Awaited<ReturnType<typeof getCurrentUser>>;
  try {
    user = await getCurrentUser();
  } catch {
    throw new Error("Não foi possível validar sua sessão. Entre novamente.");
  }
  if (!user) {
    throw new Error("Entre na sua conta para buscar alimentos.");
  }

  let token: string;
  try {
    token = await user.getIdToken();
  } catch {
    throw new Error("Não foi possível validar sua sessão. Entre novamente.");
  }
  const parameters = new URLSearchParams();
  if (barcode) {
    parameters.set("barcode", barcode);
  } else {
    parameters.set("q", query);
  }

  let response: Response;
  try {
    response = await fetch(`/api/food-log/search?${parameters.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new Error("Não foi possível conectar. Verifique sua internet.");
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error("O serviço de busca retornou uma resposta inválida.");
  }
  if (!response.ok) {
    throw new Error(
      getApiErrorMessage(body) ??
        "Não foi possível buscar alimentos. Tente novamente.",
    );
  }
  if (!isFoodSearchResponse(body)) {
    throw new Error("O serviço de busca retornou uma resposta inválida.");
  }
  return body;
}

export function useFoodSearch(query: string, barcode?: string) {
  const normalizedQuery = query.trim();
  return useQuery({
    queryKey: ["food-log", "search", barcode ?? normalizedQuery],
    queryFn: () => fetchFoodSearch(normalizedQuery, barcode),
    enabled: barcode !== undefined || normalizedQuery.length >= 2,
    staleTime: 10 * 60_000,
  });
}

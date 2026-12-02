"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuthUser } from "@/features/auth/hooks/use-auth";
import {
  isEntitlementFeature,
  type EntitlementFeature,
  type EntitlementResult,
} from "@/features/entitlements/entitlements";

function isEntitlementResult(value: unknown): value is EntitlementResult {
  if (typeof value !== "object" || value === null) return false;
  return (
    "feature" in value &&
    isEntitlementFeature(String(value.feature)) &&
    "hasAccess" in value &&
    typeof value.hasAccess === "boolean" &&
    "plan" in value &&
    (value.plan === "free" || value.plan === "premium" || value.plan === "max") &&
    "requiredPlan" in value &&
    (value.requiredPlan === "premium" || value.requiredPlan === "max")
  );
}

function getTokenPlan(claims: Record<string, unknown>) {
  const plan = claims.pratoPlan;
  if ("pratoPlan" in claims) {
    return plan === "free" || plan === "premium" || plan === "max"
      ? plan
      : "free";
  }
  return "free";
}

function tokenHasEntitlement(
  claims: Record<string, unknown>,
  feature: EntitlementFeature,
): boolean {
  const plan = getTokenPlan(claims);
  const hasExplicitPlan = "pratoPlan" in claims;
  if (feature === "ai-coach" || feature === "workout-personalized") {
    return (
      plan === "max" ||
      (!hasExplicitPlan &&
        feature === "ai-coach" &&
        claims.aiCoachAccess === "max")
    );
  }
  if (feature === "gamification") {
    return (
      plan === "premium" ||
      plan === "max" ||
      (!hasExplicitPlan && claims.gamificationAccess === "premium")
    );
  }
  return plan === "premium" || plan === "max";
}

async function fetchEntitlement(
  feature: EntitlementFeature,
  user: NonNullable<ReturnType<typeof useAuthUser>["data"]>,
): Promise<EntitlementResult> {
  async function request(token: string): Promise<EntitlementResult> {
    const response = await fetch(
      `/api/entitlements?feature=${encodeURIComponent(feature)}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      },
    );
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const message =
        typeof body === "object" &&
        body !== null &&
        "message" in body &&
        typeof body.message === "string"
          ? body.message
          : "Não foi possível verificar seu acesso. Tente novamente.";
      throw new Error(message);
    }
    if (!isEntitlementResult(body) || body.feature !== feature) {
      throw new Error("O serviço de acesso retornou uma resposta inválida.");
    }
    return body;
  }

  let tokenResult = await user.getIdTokenResult();
  let entitlement = await request(tokenResult.token);
  if (
    getTokenPlan(tokenResult.claims) !== entitlement.plan ||
    tokenHasEntitlement(tokenResult.claims, feature) !== entitlement.hasAccess
  ) {
    tokenResult = await user.getIdTokenResult(true);
    entitlement = await request(tokenResult.token);
    if (
      getTokenPlan(tokenResult.claims) !== entitlement.plan ||
      tokenHasEntitlement(tokenResult.claims, feature) !== entitlement.hasAccess
    ) {
      throw new Error(
        "Não foi possível sincronizar seu plano com a sessão Firebase. Tente novamente.",
      );
    }
  }
  return entitlement;
}

export function useEntitlement(feature: string) {
  const authSession = useAuthUser();
  const queryFeature = isEntitlementFeature(feature) ? feature : "invalid";
  const entitlementQuery = useQuery({
    queryKey: [
      "entitlements",
      authSession.data?.uid ?? null,
      queryFeature,
    ],
    queryFn: () => {
      if (!isEntitlementFeature(feature)) {
        throw new Error("O recurso solicitado não é válido.");
      }
      if (!authSession.data) {
        throw new Error("Entre na sua conta para verificar seu acesso.");
      }
      return fetchEntitlement(feature, authSession.data);
    },
    enabled: Boolean(authSession.data),
    staleTime: 30_000,
    retry: 1,
  });
  const requiredPlan: EntitlementResult["requiredPlan"] =
    entitlementQuery.data?.requiredPlan ?? "premium";

  return {
    authSession,
    entitlementQuery,
    hasAccess:
      !entitlementQuery.isError && entitlementQuery.data?.hasAccess === true,
    requiredPlan,
    isLoading: authSession.isLoading || entitlementQuery.isLoading,
    error: entitlementQuery.error,
  };
}

import "server-only";

import { cookies } from "next/headers";
import {
  AUTH_SESSION_COOKIE_NAME,
} from "@/features/auth/session-cookie";
import {
  isEntitlementFeature,
  type EntitlementFeature,
  type EntitlementPlan,
  type EntitlementResult,
} from "@/features/entitlements/entitlements";
import { verifyFirebaseAccount } from "@/services/food-providers.server";

export function getPlanFromClaims(
  claims: Record<string, unknown>,
): EntitlementPlan {
  const plan = claims.pratoPlan;
  if ("pratoPlan" in claims) {
    return plan === "free" || plan === "premium" || plan === "max"
      ? plan
      : "free";
  }

  return "free";
}

export function hasEntitlement(
  claims: Record<string, unknown>,
  feature: EntitlementFeature,
): boolean {
  const plan = getPlanFromClaims(claims);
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

export function getEntitlementResult(
  claims: Record<string, unknown>,
  feature: EntitlementFeature,
): EntitlementResult {
  const plan = getPlanFromClaims(claims);
  const requiredPlan =
    feature === "ai-coach" || feature === "workout-personalized"
      ? "max"
      : "premium";

  return {
    feature,
    hasAccess: hasEntitlement(claims, feature),
    plan,
    requiredPlan,
  };
}

export async function getSessionEntitlement(
  feature: EntitlementFeature,
): Promise<EntitlementResult> {
  if (!isEntitlementFeature(feature)) {
    throw new Error("O recurso solicitado não é válido.");
  }
  const cookieStore = await cookies();
  const idToken = cookieStore.get(AUTH_SESSION_COOKIE_NAME)?.value;
  if (!idToken) {
    return getEntitlementResult({}, feature);
  }
  const account = await verifyFirebaseAccount(idToken);
  if (!account) return getEntitlementResult({}, feature);
  return getEntitlementResult(account.customAttributes, feature);
}

import "server-only";

import { hasEntitlement } from "@/features/entitlements/entitlements.server";

export function isPremiumGamificationEntitled(
  claims: Record<string, unknown>,
): boolean {
  return hasEntitlement(claims, "gamification");
}

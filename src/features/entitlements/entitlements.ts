export const entitlementFeatures = [
  "fasting-premium",
  "recipes-premium",
  "recipe-planner",
  "education",
  "workout",
  "workout-personalized",
  "gamification",
  "tracking-micronutrients",
  "ai-coach",
] as const;

export type EntitlementFeature = (typeof entitlementFeatures)[number];
export type EntitlementPlan = "free" | "premium" | "max";

export type EntitlementResult = {
  feature: EntitlementFeature;
  hasAccess: boolean;
  plan: EntitlementPlan;
  requiredPlan: Exclude<EntitlementPlan, "free">;
};

export function isEntitlementFeature(
  value: string,
): value is EntitlementFeature {
  return entitlementFeatures.some((feature) => feature === value);
}

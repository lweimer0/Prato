import type { Timestamp } from "firebase/firestore";

export type CalculationSex = "male" | "female";

export type ActivityLevel =
  | "sedentary"
  | "lightly-active"
  | "moderately-active"
  | "very-active"
  | "extra-active";

export type GoalDirection = "maintain" | "lose" | "gain";

export type GoalProfile = {
  calculationSex: CalculationSex;
  ageYears: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
};

export type GoalTargetInput = {
  direction: GoalDirection;
  dailyCaloriesKcal: number;
  proteinPercent: number;
  carbohydratePercent: number;
  fatPercent: number;
  fiberTargetGrams: number | null;
};

export type GoalInput = {
  profile: GoalProfile;
  target: GoalTargetInput;
};

export type EnergyEstimate = {
  tmbKcal: number;
  tdeeKcal: number;
};

export type CalculatedGoalPlan = {
  profile: GoalProfile;
  target: GoalTargetInput & {
    proteinGrams: number;
    carbohydrateGrams: number;
    fatGrams: number;
  };
  energy: EnergyEstimate;
};

export type UserGoalPlan = CalculatedGoalPlan & {
  updatedAt: Timestamp;
};

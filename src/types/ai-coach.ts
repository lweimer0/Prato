export type AiCoachMessage = {
  role: "user" | "assistant";
  content: string;
};

export type AiCoachContext = {
  localDate: string;
  profile: {
    calculationSex: "male" | "female";
    ageYears: number;
    heightCm: number;
    weightKg: number;
    activityLevel: string;
  } | null;
  target: {
    direction: "maintain" | "lose" | "gain";
    dailyCaloriesKcal: number;
    proteinGrams: number;
    carbohydrateGrams: number;
    fatGrams: number;
    fiberTargetGrams: number | null;
  } | null;
  intake: {
    caloriesKcal: number | null;
    proteinGrams: number | null;
    carbohydrateGrams: number | null;
    fatGrams: number | null;
    fiberGrams: number | null;
    meals: Array<{
      meal: string;
      foods: string[];
    }>;
  };
};

export type AiCoachQuota = {
  limit: number;
  used: number;
  remaining: number;
  resetsAt: string;
};

export type AiCoachStatus = {
  hasMaxAccess: boolean;
  configured: boolean;
  quota: AiCoachQuota | null;
  message: string | null;
};

export type AiCoachRequest = {
  messages: AiCoachMessage[];
  context: AiCoachContext;
};

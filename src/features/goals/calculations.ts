import type {
  ActivityLevel,
  EnergyEstimate,
  GoalInput,
  GoalProfile,
  GoalDirection,
} from "@/types/goals";

export const activityLevelOptions: Array<{
  value: ActivityLevel;
  label: string;
  factor: number;
}> = [
  { value: "sedentary", label: "Sedentário", factor: 1.2 },
  { value: "lightly-active", label: "Levemente ativo", factor: 1.375 },
  { value: "moderately-active", label: "Moderadamente ativo", factor: 1.55 },
  { value: "very-active", label: "Muito ativo", factor: 1.725 },
  { value: "extra-active", label: "Extremamente ativo", factor: 1.9 },
];

export const goalDirectionLabels: Record<GoalDirection, string> = {
  maintain: "Manter peso",
  lose: "Reduzir peso",
  gain: "Aumentar peso",
};

function isFiniteNumber(value: number): boolean {
  return Number.isFinite(value);
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function calculateEnergyEstimate(
  profile: GoalProfile,
): EnergyEstimate {
  if (
    (profile.calculationSex !== "male" &&
      profile.calculationSex !== "female") ||
    !Number.isInteger(profile.ageYears) ||
    profile.ageYears < 18 ||
    profile.ageYears > 100 ||
    !isFiniteNumber(profile.heightCm) ||
    profile.heightCm < 100 ||
    profile.heightCm > 250 ||
    !isFiniteNumber(profile.weightKg) ||
    profile.weightKg < 25 ||
    profile.weightKg > 350
  ) {
    throw new Error("Confira idade, altura, peso e coeficiente da equação.");
  }

  const activity = activityLevelOptions.find(
    (option) => option.value === profile.activityLevel,
  );
  if (!activity) {
    throw new Error("Selecione seu nível de atividade.");
  }

  const sexConstant = profile.calculationSex === "male" ? 5 : -161;
  const tmb =
    10 * profile.weightKg +
    6.25 * profile.heightCm -
    5 * profile.ageYears +
    sexConstant;
  const tdee = tmb * activity.factor;

  if (!isFiniteNumber(tmb) || !isFiniteNumber(tdee) || tmb <= 0 || tdee <= 0) {
    throw new Error("Não foi possível calcular o gasto energético estimado.");
  }

  return {
    tmbKcal: roundToOneDecimal(tmb),
    tdeeKcal: roundToOneDecimal(tdee),
  };
}

export function calculateGoalPlan(input: GoalInput) {
  const energy = calculateEnergyEstimate(input.profile);
  const {
    direction,
    dailyCaloriesKcal,
    proteinPercent,
    carbohydratePercent,
    fatPercent,
    fiberTargetGrams,
  } = input.target;

  if (
    direction !== "maintain" &&
    direction !== "lose" &&
    direction !== "gain"
  ) {
    throw new Error("Selecione um objetivo.");
  }
  if (
    !isFiniteNumber(dailyCaloriesKcal) ||
    dailyCaloriesKcal <= 0 ||
    dailyCaloriesKcal > 10_000
  ) {
    throw new Error("Informe uma meta calórica entre 1 e 10.000 kcal.");
  }
  const percentages = [
    proteinPercent,
    carbohydratePercent,
    fatPercent,
  ];
  if (
    percentages.some(
      (percentage) =>
        !isFiniteNumber(percentage) || percentage <= 0 || percentage >= 100,
    ) ||
    Math.abs(percentages.reduce((total, percentage) => total + percentage, 0) - 100) >
      0.01
  ) {
    throw new Error("As metas de macros devem ser positivas e somar 100%.");
  }
  if (
    fiberTargetGrams !== null &&
    (!isFiniteNumber(fiberTargetGrams) ||
      fiberTargetGrams <= 0 ||
      fiberTargetGrams > 250)
  ) {
    throw new Error("A meta opcional de fibras deve ficar entre 0,1 e 250 g.");
  }
  if (direction === "lose" && dailyCaloriesKcal >= energy.tdeeKcal) {
    throw new Error(
      "Para reduzir peso, a meta calórica precisa ficar abaixo do TDEE estimado.",
    );
  }
  if (direction === "gain" && dailyCaloriesKcal <= energy.tdeeKcal) {
    throw new Error(
      "Para aumentar peso, a meta calórica precisa ficar acima do TDEE estimado.",
    );
  }

  const gramsFromCalories = (percentage: number, caloriesPerGram: number) =>
    roundToOneDecimal(
      (dailyCaloriesKcal * (percentage / 100)) / caloriesPerGram,
    );

  return {
    profile: input.profile,
    energy,
    target: {
      ...input.target,
      proteinGrams: gramsFromCalories(proteinPercent, 4),
      carbohydrateGrams: gramsFromCalories(carbohydratePercent, 4),
      fatGrams: gramsFromCalories(fatPercent, 9),
    },
  };
}

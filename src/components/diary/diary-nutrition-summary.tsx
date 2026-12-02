import type { DiaryNutritionTotals } from "@/types/diary";
import type { UserGoalPlan } from "@/types/goals";

type Props = {
  totals: DiaryNutritionTotals;
  entryCount: number;
  incompleteCount: number;
  targets?: UserGoalPlan["target"];
};

function formatValue(value: number | null): string {
  if (value === null) return "—";
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 1,
  }).format(value);
}

export function DiaryNutritionSummary({
  totals,
  entryCount,
  incompleteCount,
  targets,
}: Props) {
  const nutrients = [
    {
      label: "Energia",
      value: totals.calories,
      target: targets?.dailyCaloriesKcal,
      unit: "kcal",
    },
    {
      label: "Proteínas",
      value: totals.proteinGrams,
      target: targets?.proteinGrams,
      unit: "g",
    },
    {
      label: "Carboidratos",
      value: totals.carbohydrateGrams,
      target: targets?.carbohydrateGrams,
      unit: "g",
    },
    {
      label: "Gorduras",
      value: totals.fatGrams,
      target: targets?.fatGrams,
      unit: "g",
    },
  ];

  return (
    <section className="diary-summary" aria-labelledby="diary-summary-title">
      <div className="diary-summary-heading">
        <div>
          <p className="diary-eyebrow">RESUMO DO DIA</p>
          <h2 id="diary-summary-title">Sua alimentação</h2>
        </div>
        <span className="diary-entry-count">
          {entryCount} {entryCount === 1 ? "alimento" : "alimentos"}
        </span>
      </div>
      <div className="diary-nutrient-grid">
        {nutrients.map((nutrient) => (
          <div className="diary-nutrient" key={nutrient.label}>
            <span>{nutrient.label}</span>
            <strong>
              {formatValue(nutrient.value)}
              <small>{nutrient.unit}</small>
            </strong>
            {nutrient.target !== undefined && (
              <small className="diary-nutrient-target">
                Meta: {formatValue(nutrient.target)} {nutrient.unit}
              </small>
            )}
          </div>
        ))}
      </div>
      {incompleteCount > 0 && (
        <p className="diary-incomplete-note">
          Valores nutricionais incompletos em {incompleteCount}{" "}
          {incompleteCount === 1 ? "registro" : "registros"}; os totais somam
          apenas os valores disponíveis.
        </p>
      )}
    </section>
  );
}

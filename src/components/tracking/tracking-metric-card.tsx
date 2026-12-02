import type { TrackingNutrientMetric } from "@/types/tracking";

function formatValue(value: number | null): string {
  if (value === null) return "—";
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 1,
  }).format(value);
}

export function TrackingMetricCard({
  metric,
  targetValue,
}: {
  metric: TrackingNutrientMetric;
  targetValue?: number;
}) {
  const coverage =
    metric.value === null
      ? "Sem dados disponíveis"
      : `Disponível em ${metric.recordedEntries} de ${metric.totalEntries} alimentos`;

  return (
    <article className="tracking-metric-card">
      <span>{metric.label}</span>
      <strong>
        {formatValue(metric.value)}
        <small>{metric.unit}</small>
      </strong>
      <p>{coverage}</p>
      {targetValue !== undefined && (
        <p>
          Meta diária: {formatValue(targetValue)} {metric.unit}
        </p>
      )}
    </article>
  );
}

import type { WeightEntry } from "@/types/tracking";

type Props = {
  entries: WeightEntry[];
  startDate: string;
  endDate: string;
};

const width = 760;
const height = 280;
const padding = { top: 24, right: 24, bottom: 42, left: 62 };

function formatWeight(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 1,
  }).format(value);
}

function formatShortDate(date: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00.000Z`));
}

export function WeightTrendChart({ entries, startDate, endDate }: Props) {
  const values = entries.map((entry) => entry.weightKg);
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const spread = Math.max(maxValue - minValue, 1);
  const domainMin = minValue - spread * 0.15;
  const domainMax = maxValue + spread * 0.15;
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const firstDay = Date.parse(`${startDate}T00:00:00.000Z`);
  const lastDay = Date.parse(`${endDate}T00:00:00.000Z`);
  const dateRange = Math.max(lastDay - firstDay, 1);
  const points = entries.map((entry) => {
    const x =
      padding.left +
      ((Date.parse(`${entry.date}T00:00:00.000Z`) - firstDay) / dateRange) *
        plotWidth;
    const y =
      padding.top +
      ((domainMax - entry.weightKg) / (domainMax - domainMin)) * plotHeight;
    return { x, y, entry };
  });
  const linePoints = points.map(({ x, y }) => `${x},${y}`).join(" ");

  return (
    <figure className="tracking-chart">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-labelledby="weight-chart-title weight-chart-description"
      >
        <title id="weight-chart-title">Variação de peso</title>
        <desc id="weight-chart-description">
          Histórico de peso registrado nos últimos 30 dias, em quilogramas.
        </desc>
        {[0, 1, 2, 3].map((step) => {
          const ratio = step / 3;
          const y = padding.top + ratio * plotHeight;
          const label = domainMax - ratio * (domainMax - domainMin);
          return (
            <g key={step}>
              <line
                x1={padding.left}
                x2={width - padding.right}
                y1={y}
                y2={y}
                className="tracking-chart-grid"
              />
              <text
                x={padding.left - 10}
                y={y + 4}
                textAnchor="end"
                className="tracking-chart-label"
              >
                {formatWeight(label)}
              </text>
            </g>
          );
        })}
        <polyline
          points={linePoints}
          fill="none"
          className="tracking-chart-line"
        />
        {points.map(({ x, y, entry }) => (
          <circle
            key={entry.date}
            cx={x}
            cy={y}
            r="5"
            className="tracking-chart-point"
          >
            <title>
              {formatShortDate(entry.date)}: {formatWeight(entry.weightKg)} kg
            </title>
          </circle>
        ))}
        <text
          x={padding.left}
          y={height - 12}
          className="tracking-chart-label"
        >
          {formatShortDate(startDate)}
        </text>
        <text
          x={width - padding.right}
          y={height - 12}
          textAnchor="end"
          className="tracking-chart-label"
        >
          {formatShortDate(endDate)}
        </text>
      </svg>
      <figcaption>Registros dos últimos 30 dias · kg</figcaption>
    </figure>
  );
}

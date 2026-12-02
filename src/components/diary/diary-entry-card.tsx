import type { FoodLogEntry } from "@/types/food-log";

function formatNumber(value: number | null): string {
  if (value === null) return "—";
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 1,
  }).format(value);
}

export function DiaryEntryCard({ entry }: { entry: FoodLogEntry }) {
  const time = new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(entry.loggedAt.toDate());

  return (
    <article className="diary-entry-card">
      <div className="diary-entry-main">
        <time dateTime={entry.loggedAt.toDate().toISOString()}>{time}</time>
        <div>
          <h3>{entry.product.name}</h3>
          {entry.product.brand && (
            <p className="diary-muted">{entry.product.brand}</p>
          )}
          <p className="diary-muted">
            {formatNumber(entry.quantityGrams)} g
          </p>
        </div>
      </div>
      <dl className="diary-entry-nutrition">
        <div>
          <dt>Energia</dt>
          <dd>{formatNumber(entry.nutrition.calories)} kcal</dd>
        </div>
        <div>
          <dt>Proteína</dt>
          <dd>{formatNumber(entry.nutrition.proteinGrams)} g</dd>
        </div>
        <div>
          <dt>Carboidratos</dt>
          <dd>{formatNumber(entry.nutrition.carbohydrateGrams)} g</dd>
        </div>
        <div>
          <dt>Gorduras</dt>
          <dd>{formatNumber(entry.nutrition.fatGrams)} g</dd>
        </div>
      </dl>
    </article>
  );
}

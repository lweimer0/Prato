"use client";

import {
  formatDiaryDate,
  isValidDiaryDate,
  shiftDiaryDate,
} from "@/features/diary/date";

type Props = {
  date: string;
  today: string;
  onChange: (date: string) => void;
};

export function TrackingDateSelector({ date, today, onChange }: Props) {
  function shiftDate(days: number) {
    if (!date) return;
    const nextDate = shiftDiaryDate(date, days);
    if (nextDate <= today) onChange(nextDate);
  }

  return (
    <section className="tracking-date-panel" aria-label="Escolha a data">
      <button
        className="tracking-date-step"
        type="button"
        onClick={() => shiftDate(-1)}
        disabled={!date}
        aria-label="Dia anterior"
      >
        ←
      </button>
      <div className="tracking-date-current">
        <strong>{date ? formatDiaryDate(date) : "Carregando data..."}</strong>
        <label>
          <span className="tracking-visually-hidden">Selecionar data</span>
          <input
            type="date"
            value={date}
            max={today || undefined}
            onChange={(event) => {
              const nextDate = event.target.value;
              if (isValidDiaryDate(nextDate) && nextDate <= today) {
                onChange(nextDate);
              }
            }}
          />
        </label>
      </div>
      <button
        className="tracking-date-step"
        type="button"
        onClick={() => shiftDate(1)}
        disabled={!date || date >= today}
        aria-label="Próximo dia"
      >
        →
      </button>
      <button
        className="tracking-today-button"
        type="button"
        onClick={() => today && onChange(today)}
        disabled={!today || date === today}
      >
        Hoje
      </button>
    </section>
  );
}

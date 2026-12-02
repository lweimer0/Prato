"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useDiaryDay } from "@/features/diary/hooks/use-diary";
import { useUserGoals } from "@/features/goals/hooks/use-goals";
import {
  formatDiaryDate,
  getLocalDiaryDate,
  isValidDiaryDate,
  shiftDiaryDate,
} from "@/features/diary/date";
import { useDiaryUiStore } from "@/features/diary/store/diary-ui.store";
import { DiaryEntryCard } from "@/components/diary/diary-entry-card";
import { DiaryNavigation } from "@/components/diary/diary-navigation";
import { DiaryNutritionSummary } from "@/components/diary/diary-nutrition-summary";
import {
  foodMealLabels,
  type FoodMeal,
} from "@/types/food-log";

const mealOrder: FoodMeal[] = ["breakfast", "lunch", "dinner", "snack"];

export function DailyDiary() {
  const selectedDate = useDiaryUiStore((state) => state.selectedDate);
  const setSelectedDate = useDiaryUiStore((state) => state.setSelectedDate);
  const [today, setToday] = useState("");
  const { authSession, diaryQuery } = useDiaryDay(selectedDate);
  const { goalsQuery } = useUserGoals();

  useEffect(() => {
    const currentDate = getLocalDiaryDate();
    setToday(currentDate);
    if (!selectedDate) setSelectedDate(currentDate);
  }, [selectedDate, setSelectedDate]);

  const entriesByMeal = useMemo(() => {
    const entries = diaryQuery.data?.entries ?? [];
    return mealOrder.map((meal) => ({
      meal,
      entries: entries.filter((entry) => entry.meal === meal),
    }));
  }, [diaryQuery.data?.entries]);

  function changeDate(days: number) {
    if (!selectedDate) return;
    const nextDate = shiftDiaryDate(selectedDate, days);
    if (nextDate <= today) setSelectedDate(nextDate);
  }

  const authError = authSession.error;
  const diaryError = diaryQuery.error;

  return (
    <div className="diary-shell">
      <DiaryNavigation />
      <main className="diary-main">
        <p className="diary-eyebrow">SEU FOOD LOG</p>
        <h1>Diário alimentar</h1>
        <p className="diary-intro">
          Acompanhe o que você registrou e os nutrientes disponíveis.
        </p>

        <section className="diary-date-panel" aria-label="Escolha a data">
          <button
            className="diary-date-step"
            type="button"
            onClick={() => changeDate(-1)}
            disabled={!selectedDate}
            aria-label="Dia anterior"
          >
            ←
          </button>
          <div className="diary-date-current">
            <strong>
              {selectedDate ? formatDiaryDate(selectedDate) : "Carregando data..."}
            </strong>
            <label>
              <span className="diary-visually-hidden">Selecionar data</span>
              <input
                type="date"
                value={selectedDate}
                max={today || undefined}
                onChange={(event) => {
                  if (isValidDiaryDate(event.target.value)) {
                    setSelectedDate(event.target.value);
                  }
                }}
              />
            </label>
          </div>
          <button
            className="diary-date-step"
            type="button"
            onClick={() => changeDate(1)}
            disabled={!selectedDate || selectedDate >= today}
            aria-label="Próximo dia"
          >
            →
          </button>
          <button
            className="diary-today-button"
            type="button"
            onClick={() => today && setSelectedDate(today)}
            disabled={!today || selectedDate === today}
          >
            Hoje
          </button>
        </section>

        <div className="diary-actions">
          <p>Novos alimentos são registrados na data atual.</p>
          <Link className="diary-add-button" href="/food-log/add">
            + Adicionar alimento
          </Link>
        </div>

        {(!selectedDate || authSession.isLoading) && (
          <p className="diary-status" role="status">Carregando seu diário...</p>
        )}
        {authError && (
          <div className="diary-error" role="alert">
            <p>{authError.message}</p>
            <button type="button" onClick={() => void authSession.refetch()}>
              Tentar novamente
            </button>
          </div>
        )}
        {!authSession.isLoading && !authError && !authSession.data && (
          <div className="diary-empty">
            <p>Entre na sua conta para consultar seus registros.</p>
            <Link href="/login">Entrar</Link>
          </div>
        )}
        {authSession.data && diaryQuery.isLoading && (
          <p className="diary-status" role="status">Carregando seus registros...</p>
        )}
        {diaryError && (
          <div className="diary-error" role="alert">
            <p>{diaryError.message}</p>
            <button
              type="button"
              onClick={() => void diaryQuery.refetch()}
              disabled={diaryQuery.isFetching}
            >
              {diaryQuery.isFetching ? "Atualizando..." : "Tentar novamente"}
            </button>
          </div>
        )}
        {diaryQuery.isFetching && !diaryQuery.isLoading && (
          <p className="diary-refreshing" role="status">Atualizando...</p>
        )}
        {authSession.data && goalsQuery.isLoading && (
          <p className="diary-refreshing" role="status">Carregando metas...</p>
        )}
        {goalsQuery.error && (
          <div className="diary-error" role="alert">
            <p>{goalsQuery.error.message}</p>
            <button
              type="button"
              onClick={() => void goalsQuery.refetch()}
              disabled={goalsQuery.isFetching}
            >
              {goalsQuery.isFetching ? "Atualizando..." : "Tentar novamente"}
            </button>
          </div>
        )}

        {diaryQuery.data && diaryQuery.data.entries.length === 0 && (
          <section className="diary-empty">
            <span aria-hidden="true">✦</span>
            <h2>Nenhum alimento registrado</h2>
            <p>Adicione um alimento para começar a acompanhar este dia.</p>
            <Link href="/food-log/add">Adicionar alimento</Link>
          </section>
        )}

        {diaryQuery.data && diaryQuery.data.entries.length > 0 && (
          <div className="diary-content">
            <DiaryNutritionSummary
              totals={diaryQuery.data.totals}
              entryCount={diaryQuery.data.entries.length}
              incompleteCount={diaryQuery.data.entriesWithIncompleteNutrition}
              targets={goalsQuery.data?.target}
            />
            {goalsQuery.data === null && !goalsQuery.error && (
              <p className="diary-goals-note">
                <Link href="/goals">Defina suas metas</Link> para vê-las junto
                ao resumo diário.
              </p>
            )}
            {entriesByMeal.map(
              ({ meal, entries }) =>
                entries.length > 0 && (
                  <section className="diary-meal-section" key={meal}>
                    <h2>{foodMealLabels[meal]}</h2>
                    <div className="diary-entry-list">
                      {entries.map((entry) => (
                        <DiaryEntryCard entry={entry} key={entry.id} />
                      ))}
                    </div>
                  </section>
                ),
            )}
          </div>
        )}
      </main>
    </div>
  );
}

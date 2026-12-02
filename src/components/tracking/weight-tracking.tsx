"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSaveWeight, useWeightHistory } from "@/features/tracking/hooks/use-tracking";
import { getLocalDiaryDate, shiftDiaryDate } from "@/features/diary/date";
import { TrackingNavigation } from "@/components/tracking/tracking-navigation";
import { WeightTrendChart } from "@/components/tracking/weight-trend-chart";

function formatDate(date: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00.000Z`));
}

export function WeightTracking() {
  const [today, setToday] = useState("");
  const [weightInput, setWeightInput] = useState("");

  useEffect(() => setToday(getLocalDiaryDate()), []);

  const startDate = today ? shiftDiaryDate(today, -29) : "";
  const { authSession, weightQuery } = useWeightHistory(startDate, today);
  const saveWeight = useSaveWeight();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    saveWeight.mutate({ date: today, weightKg: Number(weightInput) });
  }

  return (
    <div className="tracking-shell">
      <TrackingNavigation />
      <main className="tracking-main">
        <p className="tracking-eyebrow">ACOMPANHAMENTO</p>
        <h1>Peso</h1>
        <p className="tracking-intro">
          Registre uma medida por dia e acompanhe seu histórico.
        </p>

        {!today && (
          <p className="tracking-status" role="status">
            Carregando a data atual...
          </p>
        )}
        {authSession.isLoading && (
          <p className="tracking-status" role="status">
            Carregando sua sessão...
          </p>
        )}
        {authSession.error && (
          <div className="tracking-error" role="alert">
            <p>{authSession.error.message}</p>
            <button type="button" onClick={() => void authSession.refetch()}>
              Tentar novamente
            </button>
          </div>
        )}
        {!authSession.isLoading &&
          !authSession.error &&
          !authSession.data && (
            <div className="tracking-empty">
              <p>Entre na sua conta para registrar seu peso.</p>
              <Link href="/login">Entrar</Link>
            </div>
          )}

        {authSession.data && (
          <>
            <section className="tracking-form-panel">
              <h2>Medida de hoje</h2>
              <form className="tracking-form" onSubmit={handleSubmit}>
                <label>
                  Peso em quilogramas
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    step="0.1"
                    required
                    value={weightInput}
                    onChange={(event) => {
                      setWeightInput(event.target.value);
                      saveWeight.reset();
                    }}
                    disabled={!today || saveWeight.isPending}
                  />
                </label>
                <button
                  className="tracking-primary-button"
                  type="submit"
                  disabled={!today || saveWeight.isPending}
                >
                  {saveWeight.isPending ? "Salvando..." : "Salvar peso"}
                </button>
              </form>
              <p className="tracking-form-note">
                Uma nova medida substitui a medida de hoje, se houver.
              </p>
              {saveWeight.error && (
                <p className="tracking-error-text" role="alert">
                  {saveWeight.error.message}
                </p>
              )}
              {saveWeight.isSuccess && (
                <p className="tracking-success" role="status">
                  Peso salvo para hoje.
                </p>
              )}
            </section>

            {weightQuery.isLoading && (
              <p className="tracking-status" role="status">
                Carregando histórico de peso...
              </p>
            )}
            {weightQuery.isFetching && !weightQuery.isLoading && (
              <p className="tracking-refreshing" role="status">
                Atualizando histórico...
              </p>
            )}
            {weightQuery.error && (
              <div className="tracking-error" role="alert">
                <p>{weightQuery.error.message}</p>
                <button
                  type="button"
                  onClick={() => void weightQuery.refetch()}
                  disabled={weightQuery.isFetching}
                >
                  {weightQuery.isFetching ? "Atualizando..." : "Tentar novamente"}
                </button>
              </div>
            )}
            {weightQuery.data && weightQuery.data.length === 0 && (
              <section className="tracking-empty">
                <h2>Sem medidas registradas</h2>
                <p>Seu histórico aparecerá aqui depois do primeiro registro.</p>
              </section>
            )}
            {weightQuery.data && weightQuery.data.length > 0 && (
              <section
                className="tracking-section tracking-history"
                aria-labelledby="weight-history-title"
              >
                <h2 id="weight-history-title">Últimos 30 dias</h2>
                <WeightTrendChart
                  entries={weightQuery.data}
                  startDate={startDate}
                  endDate={today}
                />
                <ul className="tracking-history-list">
                  {weightQuery.data
                    .slice()
                    .reverse()
                    .map((entry) => (
                      <li key={entry.date}>
                        <time dateTime={entry.date}>{formatDate(entry.date)}</time>
                        <strong>
                          {new Intl.NumberFormat("pt-BR", {
                            maximumFractionDigits: 1,
                          }).format(entry.weightKg)}{" "}
                          kg
                        </strong>
                      </li>
                    ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

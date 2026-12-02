"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  useAddWaterEntry,
  useWaterDay,
} from "@/features/tracking/hooks/use-tracking";
import { useTrackingUiStore } from "@/features/tracking/store/tracking-ui.store";
import {
  formatDiaryDate,
  getLocalDiaryDate,
} from "@/features/diary/date";
import { TrackingDateSelector } from "@/components/tracking/tracking-date-selector";
import { TrackingNavigation } from "@/components/tracking/tracking-navigation";

function formatAmount(amountMl: number): string {
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 0,
  }).format(amountMl);
}

export function WaterTracking() {
  const selectedDate = useTrackingUiStore((state) => state.selectedDate);
  const setSelectedDate = useTrackingUiStore((state) => state.setSelectedDate);
  const [today, setToday] = useState("");
  const [amountInput, setAmountInput] = useState("250");
  const { authSession, waterQuery } = useWaterDay(selectedDate);
  const addWater = useAddWaterEntry();

  useEffect(() => {
    const currentDate = getLocalDiaryDate();
    setToday(currentDate);
    if (!selectedDate) setSelectedDate(currentDate);
  }, [selectedDate, setSelectedDate]);

  const totalMl = useMemo(
    () =>
      (waterQuery.data ?? []).reduce((total, entry) => total + entry.amountMl, 0),
    [waterQuery.data],
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    addWater.mutate({
      date: selectedDate,
      amountMl: Number(amountInput),
    });
  }

  return (
    <div className="tracking-shell">
      <TrackingNavigation />
      <main className="tracking-main">
        <p className="tracking-eyebrow">ACOMPANHAMENTO</p>
        <h1>Água</h1>
        <p className="tracking-intro">
          Registre cada porção para consultar o total anotado no dia.
        </p>

        <TrackingDateSelector
          date={selectedDate}
          today={today}
          onChange={(date) => {
            setSelectedDate(date);
            addWater.reset();
          }}
        />

        {(!selectedDate || authSession.isLoading) && (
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
              <p>Entre na sua conta para registrar seu consumo de água.</p>
              <Link href="/login">Entrar</Link>
            </div>
          )}

        {authSession.data && (
          <>
            {waterQuery.data && waterQuery.data.length > 0 && (
              <section className="tracking-water-total" aria-live="polite">
                <p>Total registrado</p>
                <strong>
                  {formatAmount(totalMl)}
                  <small>ml</small>
                </strong>
                <span>
                  {new Intl.NumberFormat("pt-BR", {
                    maximumFractionDigits: 2,
                  }).format(totalMl / 1000)}{" "}
                  L registrados em {formatDiaryDate(selectedDate)}
                </span>
              </section>
            )}

            <section className="tracking-form-panel">
              <h2>Adicionar água</h2>
              <form className="tracking-form" onSubmit={handleSubmit}>
                <label>
                  Quantidade em mililitros
                  <input
                    type="number"
                    min="1"
                    max="5000"
                    step="1"
                    required
                    value={amountInput}
                    onChange={(event) => {
                      setAmountInput(event.target.value);
                      addWater.reset();
                    }}
                    disabled={!selectedDate || addWater.isPending}
                  />
                </label>
                <button
                  className="tracking-primary-button"
                  type="submit"
                  disabled={!selectedDate || addWater.isPending}
                >
                  {addWater.isPending ? "Salvando..." : "Registrar água"}
                </button>
              </form>
              {addWater.error && (
                <p className="tracking-error-text" role="alert">
                  {addWater.error.message}
                </p>
              )}
              {addWater.isSuccess && (
                <p className="tracking-success" role="status">
                  Consumo de água registrado.
                </p>
              )}
            </section>

            {waterQuery.isLoading && (
              <p className="tracking-status" role="status">
                Carregando registros de água...
              </p>
            )}
            {waterQuery.error && (
              <div className="tracking-error" role="alert">
                <p>{waterQuery.error.message}</p>
                <button
                  type="button"
                  onClick={() => void waterQuery.refetch()}
                  disabled={waterQuery.isFetching}
                >
                  {waterQuery.isFetching ? "Atualizando..." : "Tentar novamente"}
                </button>
              </div>
            )}
            {waterQuery.isFetching && !waterQuery.isLoading && (
              <p className="tracking-refreshing" role="status">
                Atualizando...
              </p>
            )}
            {waterQuery.data && waterQuery.data.length === 0 && (
              <section className="tracking-empty">
                <h2>Nenhuma água registrada</h2>
                <p>Este total considera apenas as porções adicionadas aqui.</p>
              </section>
            )}
            {waterQuery.data && waterQuery.data.length > 0 && (
              <section
                className="tracking-section tracking-history"
                aria-labelledby="water-history-title"
              >
                <h2 id="water-history-title">Registros do dia</h2>
                <ul className="tracking-history-list">
                  {waterQuery.data
                    .slice()
                    .reverse()
                    .map((entry) => (
                      <li key={entry.id}>
                        <time dateTime={entry.loggedAt.toDate().toISOString()}>
                          {new Intl.DateTimeFormat("pt-BR", {
                            hour: "2-digit",
                            minute: "2-digit",
                          }).format(entry.loggedAt.toDate())}
                        </time>
                        <strong>{formatAmount(entry.amountMl)} ml</strong>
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

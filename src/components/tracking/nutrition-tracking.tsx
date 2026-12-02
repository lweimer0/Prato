"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTrackingNutrition } from "@/features/tracking/hooks/use-tracking";
import { useUserGoals } from "@/features/goals/hooks/use-goals";
import { useTrackingUiStore } from "@/features/tracking/store/tracking-ui.store";
import { getLocalDiaryDate } from "@/features/diary/date";
import type { TrackingNutrientKey } from "@/types/tracking";
import { TrackingDateSelector } from "@/components/tracking/tracking-date-selector";
import { TrackingMetricCard } from "@/components/tracking/tracking-metric-card";
import { TrackingNavigation } from "@/components/tracking/tracking-navigation";
import { useEntitlement } from "@/features/entitlements/hooks/use-entitlement";
import { UpgradeModal } from "@/components/entitlements/upgrade-modal";

const macroKeys: TrackingNutrientKey[] = [
  "calories",
  "proteinGrams",
  "carbohydrateGrams",
  "fatGrams",
];
const micronutrientKeys: TrackingNutrientKey[] = [
  "fiberGrams",
  "sodiumMg",
  "potassiumMg",
  "calciumMg",
  "ironMg",
  "vitaminCMg",
];

export function NutritionTracking() {
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const selectedDate = useTrackingUiStore((state) => state.selectedDate);
  const setSelectedDate = useTrackingUiStore((state) => state.setSelectedDate);
  const [today, setToday] = useState("");
  const { authSession, diaryQuery, nutrients } =
    useTrackingNutrition(selectedDate);
  const { goalsQuery } = useUserGoals();
  const micronutrientAccess = useEntitlement("tracking-micronutrients");

  useEffect(() => {
    const currentDate = getLocalDiaryDate();
    setToday(currentDate);
    if (!selectedDate) setSelectedDate(currentDate);
  }, [selectedDate, setSelectedDate]);

  const entries = diaryQuery.data?.entries ?? [];
  const macros = nutrients.filter((metric) => macroKeys.includes(metric.key));
  const micronutrients = nutrients.filter((metric) =>
    micronutrientKeys.includes(metric.key),
  );
  const targets = goalsQuery.data?.target;

  function targetFor(key: TrackingNutrientKey): number | undefined {
    if (!targets) return undefined;
    switch (key) {
      case "calories":
        return targets.dailyCaloriesKcal;
      case "proteinGrams":
        return targets.proteinGrams;
      case "carbohydrateGrams":
        return targets.carbohydrateGrams;
      case "fatGrams":
        return targets.fatGrams;
      case "fiberGrams":
        return targets.fiberTargetGrams ?? undefined;
      default:
        return undefined;
    }
  }

  return (
    <div className="tracking-shell">
      <TrackingNavigation />
      <main className="tracking-main">
        <p className="tracking-eyebrow">ACOMPANHAMENTO</p>
        <h1>Nutrição</h1>
        <p className="tracking-intro">
          Totais calculados a partir dos alimentos registrados neste dia.
        </p>

        <TrackingDateSelector
          date={selectedDate}
          today={today}
          onChange={setSelectedDate}
        />

        {(!selectedDate || authSession.isLoading) && (
          <p className="tracking-status" role="status">
            Carregando seu acompanhamento...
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
              <p>Entre na sua conta para acompanhar sua nutrição.</p>
              <Link href="/login">Entrar</Link>
            </div>
          )}
        {authSession.data && diaryQuery.isLoading && (
          <p className="tracking-status" role="status">
            Carregando registros alimentares...
          </p>
        )}
        {diaryQuery.error && (
          <div className="tracking-error" role="alert">
            <p>{diaryQuery.error.message}</p>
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
          <p className="tracking-refreshing" role="status">
            Atualizando...
          </p>
        )}
        {authSession.data && goalsQuery.isLoading && (
          <p className="tracking-status" role="status">
            Carregando metas...
          </p>
        )}
        {goalsQuery.error && (
          <div className="tracking-error" role="alert">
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
        {goalsQuery.data === null && !goalsQuery.error && (
          <p className="tracking-section-note">
            <Link href="/goals">Defina suas metas</Link> para exibi-las junto
            aos valores registrados.
          </p>
        )}
        {diaryQuery.data && entries.length === 0 && (
          <section className="tracking-empty">
            <h2>Nenhum alimento registrado</h2>
            <p>
              Os nutrientes só aparecem quando estão disponíveis nos dados dos
              alimentos registrados.
            </p>
            <Link href="/food-log/add">Adicionar alimento</Link>
          </section>
        )}
        {diaryQuery.data && entries.length > 0 && (
          <div className="tracking-sections">
            <section
              className="tracking-section"
              aria-labelledby="tracking-macros-title"
            >
              <h2 id="tracking-macros-title">Macros e fibras</h2>
              <div className="tracking-metric-grid">
                {macros.map((metric) => (
                  <TrackingMetricCard
                    key={metric.key}
                    metric={metric}
                    targetValue={targetFor(metric.key)}
                  />
                ))}
              </div>
            </section>
            <section
              className="tracking-section"
              aria-labelledby="tracking-micros-title"
            >
              <h2 id="tracking-micros-title">
                Fibras e micronutrientes disponíveis
              </h2>
              {micronutrientAccess.hasAccess ? (
                <>
                  <p className="tracking-section-note">
                    Valores ausentes nos catálogos permanecem indisponíveis e
                    não são estimados.
                  </p>
                  <div className="tracking-metric-grid">
                    {micronutrients.map((metric) => (
                      <TrackingMetricCard key={metric.key} metric={metric} />
                    ))}
                  </div>
                </>
              ) : (
                <div className="tracking-section-note" role="status">
                  <p>
                    A visualização de fibras e micronutrientes é um recurso
                    Premium.
                  </p>
                  {micronutrientAccess.isLoading ? (
                    <p>Verificando seu acesso...</p>
                  ) : micronutrientAccess.error ? (
                    <>
                      <p role="alert">{micronutrientAccess.error.message}</p>
                      <button
                        type="button"
                        onClick={() =>
                          void micronutrientAccess.entitlementQuery.refetch()
                        }
                        disabled={
                          micronutrientAccess.entitlementQuery.isFetching
                        }
                      >
                        Tentar novamente
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setUpgradeModalOpen(true)}
                    >
                      Ver benefícios Premium
                    </button>
                  )}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
      {upgradeModalOpen && (
        <UpgradeModal
          feature="tracking-micronutrients"
          requiredPlan="premium"
          onClose={() => setUpgradeModalOpen(false)}
        />
      )}
    </div>
  );
}

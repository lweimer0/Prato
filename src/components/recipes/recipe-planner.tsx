"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useEntitlement } from "@/features/entitlements/hooks/use-entitlement";
import { UpgradeModal } from "@/components/entitlements/upgrade-modal";
import { RecipesNavigation } from "@/components/recipes/recipes-navigation";
import {
  useRecipeCatalog,
  useSaveWeeklyRecipePlan,
  useWeeklyRecipePlan,
} from "@/features/recipes/hooks/use-recipes";
import { getLocalDiaryDate } from "@/features/diary/date";
import type {
  RecipeCategory,
  RecipePlanDay,
  WeeklyRecipePlanInput,
} from "@/types/recipes";

const days: Array<{ value: RecipePlanDay; label: string }> = [
  { value: "monday", label: "Segunda-feira" },
  { value: "tuesday", label: "Terça-feira" },
  { value: "wednesday", label: "Quarta-feira" },
  { value: "thursday", label: "Quinta-feira" },
  { value: "friday", label: "Sexta-feira" },
  { value: "saturday", label: "Sábado" },
  { value: "sunday", label: "Domingo" },
];

const meals: Array<{ value: RecipeCategory; label: string }> = [
  { value: "breakfast", label: "Café da manhã" },
  { value: "lunch", label: "Almoço" },
  { value: "dinner", label: "Jantar" },
  { value: "snack", label: "Lanche" },
];

function getMonday(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function slotKey(day: RecipePlanDay, meal: RecipeCategory): string {
  return `${day}:${meal}`;
}

function formatLocalDate(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export function RecipePlanner() {
  const access = useEntitlement("recipe-planner");
  const [weekStart, setWeekStart] = useState("");
  const [slots, setSlots] = useState<Record<string, string>>({});
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const { catalogQuery } = useRecipeCatalog("", "all");
  const { planQuery } = useWeeklyRecipePlan(weekStart, access.hasAccess);
  const savePlan = useSaveWeeklyRecipePlan(access.hasAccess);
  const availableRecipes = useMemo(
    () => catalogQuery.data?.items ?? [],
    [catalogQuery.data],
  );

  useEffect(() => {
    setWeekStart(getMonday(getLocalDiaryDate()));
  }, []);

  useEffect(() => {
    if (!planQuery.data) {
      setSlots({});
      return;
    }
    const savedSlots: Record<string, string> = {};
    for (const meal of planQuery.data.meals) {
      savedSlots[slotKey(meal.day, meal.meal)] = meal.recipeId;
    }
    setSlots(savedSlots);
  }, [planQuery.data]);

  function moveWeek(amount: number) {
    const date = new Date(`${weekStart}T12:00:00`);
    date.setDate(date.getDate() + amount * 7);
    setWeekStart(getMonday(formatLocalDate(date)));
    setSlots({});
    savePlan.reset();
  }

  function updateSlot(
    day: RecipePlanDay,
    meal: RecipeCategory,
    recipeId: string,
  ) {
    const key = slotKey(day, meal);
    setSlots((current) => {
      const next = { ...current };
      if (recipeId) next[key] = recipeId;
      else delete next[key];
      return next;
    });
    savePlan.reset();
  }

  function save() {
    if (!weekStart) return;
    const input: WeeklyRecipePlanInput = {
      weekStart,
      meals: days.flatMap((day) =>
        meals.flatMap((meal) => {
          const recipeId = slots[slotKey(day.value, meal.value)];
          return recipeId
            ? [{ day: day.value, meal: meal.value, recipeId }]
            : [];
        }),
      ),
    };
    savePlan.mutate(input);
  }

  if (access.isLoading) {
    return (
      <main className="recipes-shell">
        <RecipesNavigation current="planner" />
        <div className="recipes-main">
          <p className="recipes-status" role="status">
            Verificando acesso ao planner...
          </p>
        </div>
      </main>
    );
  }

  if (access.error) {
    return (
      <main className="recipes-shell">
        <RecipesNavigation current="planner" />
        <div className="recipes-main">
          <div className="recipes-error" role="alert">
            <p>{access.error.message}</p>
            <button
              type="button"
              onClick={() => void access.entitlementQuery.refetch()}
            >
              Tentar novamente
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (access.authSession.error) {
    return (
      <div className="recipes-shell">
        <RecipesNavigation current="planner" />
        <main className="recipes-main">
          <div className="recipes-error" role="alert">
            <p>{access.authSession.error.message}</p>
            <button
              type="button"
              onClick={() => void access.authSession.refetch()}
            >
              Tentar novamente
            </button>
          </div>
        </main>
      </div>
    );
  }

  if (!access.authSession.data) {
    return (
      <main className="recipes-shell">
        <RecipesNavigation current="planner" />
        <div className="recipes-main">
          <section className="recipe-premium-panel">
            <h1>Entre para continuar</h1>
            <p>Seu planner semanal fica associado à sua conta.</p>
            <Link href="/login">Entrar</Link>
          </section>
        </div>
      </main>
    );
  }

  if (!access.hasAccess) {
    return (
      <div className="recipes-shell">
        <RecipesNavigation current="planner" />
        <main className="recipes-main">
          <p className="recipes-eyebrow">ORGANIZAÇÃO DAS REFEIÇÕES</p>
          <h1>Planner semanal</h1>
          <section className="recipe-premium-panel">
            <span className="recipe-access-badge">Premium</span>
            <h2>Planeje uma semana de refeições</h2>
            <p>
              Salve e consulte seu planejamento semanal quando o serviço
              confirmar o acesso Premium.
            </p>
            <button
              className="recipes-primary-link"
              type="button"
              onClick={() => setUpgradeModalOpen(true)}
            >
              Ver benefícios Premium
            </button>
            <Link className="recipes-primary-link" href="/recipes">
              Explorar receitas
            </Link>
          </section>
        </main>
        {upgradeModalOpen && (
          <UpgradeModal
            feature="recipe-planner"
            requiredPlan="premium"
            onClose={() => setUpgradeModalOpen(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="recipes-shell">
      <RecipesNavigation current="planner" />
      <main className="recipes-main">
        <p className="recipes-eyebrow">ORGANIZAÇÃO DAS REFEIÇÕES</p>
        <h1>Planner semanal</h1>
        <p className="recipes-intro">
          Escolha receitas para cada refeição. As alterações só são salvas
          quando você confirma.
        </p>
        <section className="planner-week-controls" aria-label="Semana">
          <button type="button" onClick={() => moveWeek(-1)} disabled={!weekStart}>
            Semana anterior
          </button>
          <strong>Semana de {weekStart || "..."}</strong>
          <button type="button" onClick={() => moveWeek(1)} disabled={!weekStart}>
            Próxima semana
          </button>
        </section>
        {catalogQuery.isLoading && (
          <p className="recipes-status" role="status">
            Carregando receitas...
          </p>
        )}
        {catalogQuery.error && (
          <div className="recipes-error" role="alert">
            <p>{catalogQuery.error.message}</p>
            <button
              type="button"
              onClick={() => void catalogQuery.refetch()}
              disabled={catalogQuery.isFetching}
            >
              Tentar novamente
            </button>
          </div>
        )}
        {planQuery.isLoading && (
          <p className="recipes-status" role="status">
            Carregando seu planejamento...
          </p>
        )}
        {planQuery.error && (
          <div className="recipes-error" role="alert">
            <p>{planQuery.error.message}</p>
            <button
              type="button"
              onClick={() => void planQuery.refetch()}
              disabled={planQuery.isFetching}
            >
              Tentar novamente
            </button>
          </div>
        )}
        {availableRecipes.length > 0 && (
          <div className="planner-week-grid">
            {days.map((day) => (
              <section className="planner-day-card" key={day.value}>
                <h2>{day.label}</h2>
                {meals.map((meal) => (
                  <label key={meal.value}>
                    {meal.label}
                    <select
                      value={slots[slotKey(day.value, meal.value)] ?? ""}
                      onChange={(event) => {
                        const value = event.target.value;
                        if (
                          value &&
                          !availableRecipes.some((recipe) => recipe.id === value)
                        ) {
                          return;
                        }
                        updateSlot(day.value, meal.value, value);
                      }}
                    >
                      <option value="">Não planejado</option>
                      {availableRecipes.map((recipe) => (
                        <option key={recipe.id} value={recipe.id}>
                          {recipe.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </section>
            ))}
          </div>
        )}
        {catalogQuery.data?.items.length === 0 && (
          <p className="recipes-empty">Não há receitas para planejar.</p>
        )}
        <button
          className="recipes-primary-link planner-save-button"
          type="button"
          onClick={save}
          disabled={
            !weekStart ||
            catalogQuery.isLoading ||
            planQuery.isLoading ||
            savePlan.isPending
          }
        >
          {savePlan.isPending ? "Salvando..." : "Salvar planejamento"}
        </button>
        {savePlan.error && (
          <p className="recipes-error" role="alert">
            {savePlan.error.message}
          </p>
        )}
        {savePlan.isSuccess && (
          <p className="recipes-success" role="status">
            Planejamento salvo com sucesso.
          </p>
        )}
      </main>
    </div>
  );
}

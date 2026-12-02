"use client";

import { useState, type FormEvent } from "react";
import {
  activityLevelOptions,
  calculateEnergyEstimate,
  calculateGoalPlan,
  goalDirectionLabels,
} from "@/features/goals/calculations";
import { useSaveUserGoals } from "@/features/goals/hooks/use-goals";
import type {
  ActivityLevel,
  CalculationSex,
  EnergyEstimate,
  GoalInput,
  UserGoalPlan,
} from "@/types/goals";

type GoalDraft = {
  calculationSex: string;
  ageYears: string;
  heightCm: string;
  weightKg: string;
  activityLevel: string;
  direction: string;
  dailyCaloriesKcal: string;
  proteinPercent: string;
  carbohydratePercent: string;
  fatPercent: string;
  fiberTargetGrams: string;
};

function isCalculationSex(value: string): value is CalculationSex {
  return value === "male" || value === "female";
}

function isActivityLevel(value: string): value is ActivityLevel {
  return activityLevelOptions.some((option) => option.value === value);
}

const emptyDraft: GoalDraft = {
  calculationSex: "",
  ageYears: "",
  heightCm: "",
  weightKg: "",
  activityLevel: "",
  direction: "",
  dailyCaloriesKcal: "",
  proteinPercent: "",
  carbohydratePercent: "",
  fatPercent: "",
  fiberTargetGrams: "",
};

function draftFromPlan(plan?: UserGoalPlan): GoalDraft {
  if (!plan) return { ...emptyDraft };
  return {
    calculationSex: plan.profile.calculationSex,
    ageYears: String(plan.profile.ageYears),
    heightCm: String(plan.profile.heightCm),
    weightKg: String(plan.profile.weightKg),
    activityLevel: plan.profile.activityLevel,
    direction: plan.target.direction,
    dailyCaloriesKcal: String(plan.target.dailyCaloriesKcal),
    proteinPercent: String(plan.target.proteinPercent),
    carbohydratePercent: String(plan.target.carbohydratePercent),
    fatPercent: String(plan.target.fatPercent),
    fiberTargetGrams:
      plan.target.fiberTargetGrams === null
        ? ""
        : String(plan.target.fiberTargetGrams),
  };
}

function requiredNumber(value: string, label: string): number {
  if (!value.trim()) throw new Error(`Preencha ${label}.`);
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error(`Informe ${label} como número.`);
  return parsed;
}

function parseDraft(draft: GoalDraft): GoalInput {
  const calculationSex = draft.calculationSex;
  const activityLevel = draft.activityLevel;
  const direction = draft.direction;
  if (!isCalculationSex(calculationSex)) {
    throw new Error("Selecione um coeficiente da equação.");
  }
  if (!isActivityLevel(activityLevel)) {
    throw new Error("Selecione seu nível de atividade.");
  }
  if (direction !== "maintain" && direction !== "lose" && direction !== "gain") {
    throw new Error("Selecione seu objetivo.");
  }

  const input: GoalInput = {
    profile: {
      calculationSex,
      ageYears: requiredNumber(draft.ageYears, "sua idade"),
      heightCm: requiredNumber(draft.heightCm, "sua altura"),
      weightKg: requiredNumber(draft.weightKg, "seu peso"),
      activityLevel,
    },
    target: {
      direction,
      dailyCaloriesKcal: requiredNumber(
        draft.dailyCaloriesKcal,
        "sua meta calórica diária",
      ),
      proteinPercent: requiredNumber(draft.proteinPercent, "a meta de proteína"),
      carbohydratePercent: requiredNumber(
        draft.carbohydratePercent,
        "a meta de carboidratos",
      ),
      fatPercent: requiredNumber(draft.fatPercent, "a meta de gorduras"),
      fiberTargetGrams: draft.fiberTargetGrams.trim()
        ? requiredNumber(draft.fiberTargetGrams, "a meta de fibras")
        : null,
    },
  };
  calculateGoalPlan(input);
  return input;
}

type EnergyPreview = {
  estimate: EnergyEstimate | null;
  error: string | null;
};

function energyPreview(draft: GoalDraft): EnergyPreview {
  if (
    !isCalculationSex(draft.calculationSex) ||
    !isActivityLevel(draft.activityLevel) ||
    !draft.ageYears.trim() ||
    !draft.heightCm.trim() ||
    !draft.weightKg.trim()
  ) {
    return { estimate: null, error: null };
  }

  try {
    return {
      estimate: calculateEnergyEstimate({
        calculationSex: draft.calculationSex,
        ageYears: Number(draft.ageYears),
        heightCm: Number(draft.heightCm),
        weightKg: Number(draft.weightKg),
        activityLevel: draft.activityLevel,
      }),
      error: null,
    };
  } catch (error) {
    return {
      estimate: null,
      error:
        error instanceof Error
          ? error.message
          : "Não foi possível calcular a estimativa energética.",
    };
  }
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 1,
  }).format(value);
}

type Props = {
  initialPlan?: UserGoalPlan;
  onSaved: () => void;
  onCancel?: () => void;
};

export function GoalsForm({ initialPlan, onSaved, onCancel }: Props) {
  const [draft, setDraft] = useState(() => draftFromPlan(initialPlan));
  const [formError, setFormError] = useState<string | null>(null);
  const saveGoals = useSaveUserGoals();
  const preview = energyPreview(draft);

  function updateDraft<Key extends keyof GoalDraft>(
    key: Key,
    value: GoalDraft[Key],
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
    setFormError(null);
    saveGoals.reset();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    try {
      const input = parseDraft(draft);
      await saveGoals.mutateAsync(input);
      onSaved();
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Não foi possível salvar seu perfil e suas metas.",
      );
    }
  }

  return (
    <section className="goals-panel">
      <div className="goals-panel-heading">
        <div>
          <p className="goals-eyebrow">DADOS INFORMADOS POR VOCÊ</p>
          <h2>{initialPlan ? "Editar perfil e metas" : "Configurar perfil e metas"}</h2>
        </div>
        {onCancel && (
          <button
            className="goals-secondary-button"
            type="button"
            onClick={onCancel}
          >
            Cancelar
          </button>
        )}
      </div>
      {!initialPlan && (
        <p className="goals-form-intro">
          Não preencherei dados por você. Informe os campos necessários para
          calcular uma estimativa e escolher suas metas.
        </p>
      )}

      <form className="goals-form" onSubmit={handleSubmit}>
        <fieldset>
          <legend>Perfil</legend>
          <label>
            Coeficiente da equação
            <select
              required
              value={draft.calculationSex}
              onChange={(event) =>
                updateDraft("calculationSex", event.target.value)
              }
            >
              <option value="">Selecione</option>
              <option value="female">Feminino (−161)</option>
              <option value="male">Masculino (+5)</option>
            </select>
          </label>
          <p className="goals-field-note">
            Mifflin–St Jeor oferece esses dois coeficientes e não representa
            todas as variações individuais. Escolha o que considera aplicável.
          </p>
          <div className="goals-fields-grid">
            <label>
              Idade (anos)
              <input
                type="number"
                min="18"
                max="100"
                step="1"
                required
                value={draft.ageYears}
                onChange={(event) => updateDraft("ageYears", event.target.value)}
              />
            </label>
            <label>
              Altura (cm)
              <input
                type="number"
                min="100"
                max="250"
                step="1"
                required
                value={draft.heightCm}
                onChange={(event) => updateDraft("heightCm", event.target.value)}
              />
            </label>
            <label>
              Peso atual (kg)
              <input
                type="number"
                min="25"
                max="350"
                step="0.1"
                required
                value={draft.weightKg}
                onChange={(event) => updateDraft("weightKg", event.target.value)}
              />
            </label>
            <label>
              Nível de atividade
              <select
                required
                value={draft.activityLevel}
                onChange={(event) =>
                  updateDraft("activityLevel", event.target.value)
                }
              >
                <option value="">Selecione</option>
                {activityLevelOptions.map((option) => (
                  <option value={option.value} key={option.value}>
                    {option.label} ({String(option.factor).replace(".", ",")})
                  </option>
                ))}
              </select>
            </label>
          </div>
        </fieldset>

        <fieldset>
          <legend>Objetivo e energia</legend>
          <label>
            Objetivo
            <select
              required
              value={draft.direction}
              onChange={(event) => updateDraft("direction", event.target.value)}
            >
              <option value="">Selecione</option>
              {Object.entries(goalDirectionLabels).map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Meta calórica diária (kcal)
            <input
              type="number"
              min="1"
              max="10000"
              step="1"
              required
              value={draft.dailyCaloriesKcal}
              onChange={(event) =>
                updateDraft("dailyCaloriesKcal", event.target.value)
              }
            />
          </label>
          <p className="goals-field-note">
            Defina a meta calórica. Para manutenção, você pode preencher o TDEE
            estimado abaixo; para reduzir ou aumentar peso, escolha a meta com
            orientação apropriada.
          </p>
          <button
            className="goals-secondary-button"
            type="button"
            disabled={!preview.estimate || draft.direction !== "maintain"}
            onClick={() => {
              if (preview.estimate) {
                updateDraft(
                  "dailyCaloriesKcal",
                  String(Math.round(preview.estimate.tdeeKcal)),
                );
              }
            }}
          >
            Usar TDEE estimado para manutenção
          </button>
          {preview.estimate && (
            <div className="goals-estimates" aria-live="polite">
              <p>
                <span>TMB estimada</span>
                <strong>{formatNumber(preview.estimate.tmbKcal)} kcal/dia</strong>
              </p>
              <p>
                <span>TDEE estimado</span>
                <strong>{formatNumber(preview.estimate.tdeeKcal)} kcal/dia</strong>
              </p>
            </div>
          )}
          {!preview.estimate && (
            <p className="goals-field-note">
              {preview.error ??
                "Preencha os dados válidos do perfil para ver a estimativa."}
            </p>
          )}
        </fieldset>

        <fieldset>
          <legend>Distribuição de macros</legend>
          <p className="goals-field-note">
            Informe percentuais que somem 100%. Os gramas são calculados a
            partir da meta calórica escolhida.
          </p>
          <div className="goals-fields-grid goals-macro-grid">
            <label>
              Proteína (%)
              <input
                type="number"
                min="1"
                max="99"
                step="1"
                required
                value={draft.proteinPercent}
                onChange={(event) =>
                  updateDraft("proteinPercent", event.target.value)
                }
              />
            </label>
            <label>
              Carboidratos (%)
              <input
                type="number"
                min="1"
                max="99"
                step="1"
                required
                value={draft.carbohydratePercent}
                onChange={(event) =>
                  updateDraft("carbohydratePercent", event.target.value)
                }
              />
            </label>
            <label>
              Gorduras (%)
              <input
                type="number"
                min="1"
                max="99"
                step="1"
                required
                value={draft.fatPercent}
                onChange={(event) => updateDraft("fatPercent", event.target.value)}
              />
            </label>
          </div>
          <label>
            Meta de fibras (g, opcional)
            <input
              type="number"
              min="0.1"
              max="250"
              step="0.1"
              value={draft.fiberTargetGrams}
              onChange={(event) =>
                updateDraft("fiberTargetGrams", event.target.value)
              }
            />
          </label>
        </fieldset>

        <p className="goals-disclaimer">
          TMB e TDEE são estimativas informativas, não diagnóstico nem
          prescrição. Metas podem não ser adequadas a todas as pessoas; consulte
          um profissional de saúde antes de mudanças importantes.
        </p>
        {formError && (
          <p className="goals-error-text" role="alert">
            {formError}
          </p>
        )}
        <button
          className="goals-primary-button"
          type="submit"
          disabled={saveGoals.isPending}
        >
          {saveGoals.isPending ? "Salvando..." : "Salvar perfil e metas"}
        </button>
      </form>
    </section>
  );
}

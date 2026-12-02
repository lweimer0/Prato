"use client";

import { useState } from "react";
import Link from "next/link";
import {
  activityLevelOptions,
  goalDirectionLabels,
} from "@/features/goals/calculations";
import { useUserGoals } from "@/features/goals/hooks/use-goals";
import { GoalsForm } from "@/components/goals/goals-form";
import { GoalsNavigation } from "@/components/goals/goals-navigation";
import type { UserGoalPlan } from "@/types/goals";

function formatNumber(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 1,
  }).format(value);
}

function GoalPlanSummary({
  plan,
  onEdit,
}: {
  plan: UserGoalPlan;
  onEdit: () => void;
}) {
  const activityLabel =
    activityLevelOptions.find(
      (option) => option.value === plan.profile.activityLevel,
    )?.label ?? "Não informado";

  return (
    <div className="goals-plan">
      <section className="goals-panel">
        <div className="goals-panel-heading">
          <div>
            <p className="goals-eyebrow">ESTIMATIVA ENERGÉTICA</p>
            <h2>
              {goalDirectionLabels[plan.target.direction]}
            </h2>
          </div>
          <button
            className="goals-secondary-button"
            type="button"
            onClick={onEdit}
          >
            Editar perfil e metas
          </button>
        </div>
        <div className="goals-energy-grid">
          <article>
            <span>TMB estimada</span>
            <strong>{formatNumber(plan.energy.tmbKcal)} kcal/dia</strong>
            <p>Energia estimada em repouso pela equação Mifflin–St Jeor.</p>
          </article>
          <article>
            <span>TDEE estimado</span>
            <strong>{formatNumber(plan.energy.tdeeKcal)} kcal/dia</strong>
            <p>Estimativa ajustada pelo nível de atividade informado.</p>
          </article>
          <article>
            <span>Meta diária escolhida</span>
            <strong>{formatNumber(plan.target.dailyCaloriesKcal)} kcal</strong>
            <p>Meta definida por você; não é uma prescrição.</p>
          </article>
        </div>
      </section>

      <section className="goals-panel" aria-labelledby="goals-macro-title">
        <p className="goals-eyebrow">METAS NUTRICIONAIS</p>
        <h2 id="goals-macro-title">Distribuição diária de macros</h2>
        <div className="goals-macro-list">
          <div>
            <span>Proteínas</span>
            <strong>
              {formatNumber(plan.target.proteinGrams)} g
              <small>{plan.target.proteinPercent}%</small>
            </strong>
          </div>
          <div>
            <span>Carboidratos</span>
            <strong>
              {formatNumber(plan.target.carbohydrateGrams)} g
              <small>{plan.target.carbohydratePercent}%</small>
            </strong>
          </div>
          <div>
            <span>Gorduras</span>
            <strong>
              {formatNumber(plan.target.fatGrams)} g
              <small>{plan.target.fatPercent}%</small>
            </strong>
          </div>
          {plan.target.fiberTargetGrams !== null && (
            <div>
              <span>Fibras</span>
              <strong>{formatNumber(plan.target.fiberTargetGrams)} g</strong>
            </div>
          )}
        </div>
        <p className="goals-summary-note">
          Os gramas dos macros usam 4 kcal/g para proteínas e carboidratos e
          9 kcal/g para gorduras.
        </p>
      </section>

      <section className="goals-panel">
        <p className="goals-eyebrow">PERFIL INFORMADO</p>
        <h2>Dados usados no cálculo</h2>
        <dl className="goals-profile-list">
          <div>
            <dt>Idade</dt>
            <dd>{plan.profile.ageYears} anos</dd>
          </div>
          <div>
            <dt>Altura</dt>
            <dd>{formatNumber(plan.profile.heightCm)} cm</dd>
          </div>
          <div>
            <dt>Peso</dt>
            <dd>{formatNumber(plan.profile.weightKg)} kg</dd>
          </div>
          <div>
            <dt>Atividade</dt>
            <dd>{activityLabel}</dd>
          </div>
          <div>
            <dt>Coeficiente da equação</dt>
            <dd>
              {plan.profile.calculationSex === "female" ? "Feminino" : "Masculino"}
            </dd>
          </div>
        </dl>
      </section>

      <p className="goals-disclaimer">
        Estes valores são estimativas informativas e não substituem avaliação
        profissional. Se seus dados mudarem, atualize o perfil e as metas.
      </p>
      <Link className="goals-tracking-link" href="/tracking">
        Ver acompanhamento nutricional
      </Link>
    </div>
  );
}

export function GoalsPage() {
  const { authSession, goalsQuery } = useUserGoals();
  const [isEditing, setIsEditing] = useState(false);

  return (
    <div className="goals-shell">
      <GoalsNavigation />
      <main className="goals-main">
        <p className="goals-eyebrow">PERFIL E OBJETIVOS</p>
        <h1>Suas metas</h1>
        <p className="goals-intro">
          Informe seus dados para calcular uma estimativa e definir metas
          nutricionais pessoais.
        </p>

        {authSession.isLoading && (
          <p className="goals-status" role="status">
            Carregando sua sessão...
          </p>
        )}
        {authSession.error && (
          <div className="goals-error" role="alert">
            <p>{authSession.error.message}</p>
            <button type="button" onClick={() => void authSession.refetch()}>
              Tentar novamente
            </button>
          </div>
        )}
        {!authSession.isLoading &&
          !authSession.error &&
          !authSession.data && (
            <section className="goals-empty">
              <p>Entre na sua conta para salvar seu perfil e suas metas.</p>
              <Link href="/login">Entrar</Link>
            </section>
          )}

        {authSession.data && goalsQuery.isLoading && (
          <p className="goals-status" role="status">
            Carregando perfil e metas...
          </p>
        )}
        {goalsQuery.error && (
          <div className="goals-error" role="alert">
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
        {goalsQuery.isFetching && !goalsQuery.isLoading && (
          <p className="goals-refreshing" role="status">
            Atualizando...
          </p>
        )}
        {authSession.data &&
          goalsQuery.data === null &&
          !goalsQuery.error && (
            <GoalsForm
              key="new-goals"
              onSaved={() => setIsEditing(false)}
            />
          )}
        {authSession.data &&
          goalsQuery.data &&
          !isEditing &&
          !goalsQuery.error && (
            <GoalPlanSummary
              plan={goalsQuery.data}
              onEdit={() => setIsEditing(true)}
            />
          )}
        {authSession.data &&
          goalsQuery.data &&
          isEditing &&
          !goalsQuery.error && (
            <GoalsForm
              key={goalsQuery.data.updatedAt.toMillis()}
              initialPlan={goalsQuery.data}
              onSaved={() => setIsEditing(false)}
              onCancel={() => setIsEditing(false)}
            />
          )}
      </main>
    </div>
  );
}

"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { getLocalDiaryDate } from "@/features/diary/date";
import {
  useConnectFitbit,
  useDisconnectFitbit,
  useFitbitStatus,
  useSaveManualWorkoutLog,
  useSyncFitbitWorkoutLog,
  useWorkoutLog,
} from "@/features/workout/hooks/use-workout";
import type {
  FitbitDailyMetrics,
  WorkoutMetricInput,
  WorkoutRoutinePreview,
} from "@/types/workout";
import { useEntitlement } from "@/features/entitlements/hooks/use-entitlement";
import { UpgradeModal } from "@/components/entitlements/upgrade-modal";

function displayMetric(value: number | null | undefined): string {
  return value === null || value === undefined
    ? "Sem dados"
    : new Intl.NumberFormat("pt-BR").format(value);
}

function displaySleep(value: number | null | undefined): string {
  if (value === null || value === undefined) return "Sem dados";
  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  return `${hours} h ${String(minutes).padStart(2, "0")} min`;
}

function metricSourceLabel(source: "manual" | "fitbit" | null | undefined) {
  if (source === "fitbit") return "Fitbit";
  if (source === "manual") return "Entrada manual";
  return "Origem indisponível";
}

function parseOptionalNumber(value: string): number | undefined {
  if (!value.trim()) return undefined;
  return Number(value);
}

function syncMessage(metrics: FitbitDailyMetrics): string {
  if (metrics.unavailableScopes.length > 0) {
    const scopes = metrics.unavailableScopes
      .map((scope) => (scope === "activity" ? "atividade" : "sono"))
      .join(" e ");
    return `O Fitbit não liberou os dados de ${scopes}. Os outros dados disponíveis foram sincronizados.`;
  }
  if (
    metrics.steps === null &&
    metrics.caloriesBurnedKcal === null &&
    metrics.sleepMinutes === null
  ) {
    return "O Fitbit não retornou dados para esta data.";
  }
  return "Dados disponíveis do Fitbit sincronizados.";
}

export function WorkoutPage({
  routines,
}: {
  routines: WorkoutRoutinePreview[];
}) {
  const [localDate, setLocalDate] = useState("");
  const [stepsInput, setStepsInput] = useState("");
  const [caloriesInput, setCaloriesInput] = useState("");
  const [sleepInput, setSleepInput] = useState("");
  const [notice, setNotice] = useState("");
  const [fitbitRedirectNotice, setFitbitRedirectNotice] = useState("");
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const { authSession, logQuery } = useWorkoutLog(localDate);
  const { statusQuery } = useFitbitStatus();
  const connectMutation = useConnectFitbit();
  const disconnectMutation = useDisconnectFitbit();
  const saveManualMutation = useSaveManualWorkoutLog(localDate);
  const syncMutation = useSyncFitbitWorkoutLog(localDate);
  const personalizedAccess = useEntitlement("workout-personalized");
  const fitbitStatus = statusQuery.data;
  const isFitbitConnected = fitbitStatus?.connected === true;

  useEffect(() => {
    setLocalDate(getLocalDiaryDate());
    const currentUrl = new URL(window.location.href);
    const result = currentUrl.searchParams.get("fitbit");
    const messages: Record<string, string> = {
      connected: "A conta Fitbit foi conectada.",
      denied: "A autorização Fitbit foi cancelada.",
      error: "Não foi possível concluir a conexão Fitbit. Tente novamente.",
    };
    if (result && messages[result]) {
      setFitbitRedirectNotice(messages[result]);
      currentUrl.searchParams.delete("fitbit");
      window.history.replaceState(
        {},
        "",
        `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`,
      );
    }
  }, []);

  useEffect(() => {
    setStepsInput(logQuery.data?.steps?.toString() ?? "");
    setCaloriesInput(logQuery.data?.caloriesBurnedKcal?.toString() ?? "");
    setSleepInput(logQuery.data?.sleepMinutes?.toString() ?? "");
  }, [localDate, logQuery.data]);

  function startFitbitAuthorization() {
    setNotice("");
    connectMutation.mutate(undefined, {
      onSuccess: ({ authorizationUrl }) => {
        window.location.assign(authorizationUrl);
      },
    });
  }

  function saveManualEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    const input: WorkoutMetricInput = {
      ...(stepsInput.trim() && { steps: parseOptionalNumber(stepsInput) }),
      ...(caloriesInput.trim() && {
        caloriesBurnedKcal: parseOptionalNumber(caloriesInput),
      }),
      ...(sleepInput.trim() && {
        sleepMinutes: parseOptionalNumber(sleepInput),
      }),
    };
    if (
      input.steps === undefined &&
      input.caloriesBurnedKcal === undefined &&
      input.sleepMinutes === undefined
    ) {
      setNotice("Informe ao menos um dado para salvar.");
      return;
    }
    saveManualMutation.mutate(input, {
      onSuccess: () => setNotice("Dados manuais salvos."),
    });
  }

  return (
    <div className="workout-shell">
      <header className="workout-header">
        <Link className="workout-brand" href="/workout">
          prato<span>.</span>
        </Link>
        <nav aria-label="Navegação de treino">
          <Link aria-current="page" href="/workout">
            Treino · Premium
          </Link>
          <Link href="/tracking">Acompanhamento</Link>
          <Link href="/recipes">Receitas</Link>
          <Link href="/education">Educação</Link>
          <Link href="/gamification">Gamificação · Premium</Link>
          <Link href="/ai-coach">AI Coach · Max</Link>
          <Link href="/settings">Configurações</Link>
        </nav>
      </header>

      <main className="workout-main">
        <p className="workout-eyebrow">MOVIMENTO E BEM-ESTAR</p>
        <h1>Treino</h1>
        <p className="workout-intro">
          Consulte os dados que você registrou ou sincronize métricas
          disponíveis no Fitbit. Nenhum dado ausente é estimado.
        </p>

        {fitbitRedirectNotice && (
          <p className="workout-notice" role="status">
            {fitbitRedirectNotice}
          </p>
        )}
        {authSession.isLoading && (
          <p className="workout-status" role="status">
            Verificando sua sessão...
          </p>
        )}
        {authSession.error && (
          <p className="workout-error" role="alert">
            Não foi possível verificar sua sessão. Entre novamente.
          </p>
        )}
        {!authSession.isLoading && !authSession.data && (
          <section className="workout-access-panel">
            <h2>Entre na sua conta</h2>
            <p>
              Os registros de atividade são privados e ficam associados à sua
              conta.
            </p>
            <Link className="workout-primary-link" href="/login">
              Entrar
            </Link>
          </section>
        )}

        {authSession.data && (
          <>
            <section className="workout-panel">
              <div className="workout-panel-heading">
                <div>
                  <p className="workout-eyebrow">CONEXÃO DE DADOS</p>
                  <h2>Fitbit</h2>
                </div>
                {fitbitStatus?.connected && (
                  <span className="workout-connected-badge">Conectado</span>
                )}
              </div>

              {statusQuery.isLoading && (
                <p className="workout-status" role="status">
                  Verificando a conexão Fitbit...
                </p>
              )}
              {statusQuery.error && (
                <div className="workout-error" role="alert">
                  <p>{statusQuery.error.message}</p>
                  <button
                    type="button"
                    onClick={() => void statusQuery.refetch()}
                    disabled={statusQuery.isFetching}
                  >
                    {statusQuery.isFetching ? "Atualizando..." : "Tentar novamente"}
                  </button>
                </div>
              )}
              {statusQuery.data?.message && !statusQuery.data.configured && (
                <p className="workout-warning" role="status">
                  Fitbit não configurado no servidor. A entrada manual continua
                  disponível.
                </p>
              )}
              {statusQuery.data?.configured &&
                !statusQuery.data.connected &&
                !statusQuery.isLoading && (
                  <>
                    <p>
                      Conecte sua conta para importar passos, calorias totais
                      informadas pelo Fitbit e minutos de sono. Os tokens ficam
                      protegidos no servidor e não são enviados ao navegador.
                    </p>
                    <button
                      className="workout-primary-button"
                      type="button"
                      onClick={startFitbitAuthorization}
                      disabled={connectMutation.isPending}
                    >
                      {connectMutation.isPending
                        ? "Preparando conexão..."
                        : "Conectar Fitbit"}
                    </button>
                  </>
                )}
              {fitbitStatus?.connected && (
                <>
                  <p>
                    Permissões autorizadas:{" "}
                    {fitbitStatus.scopes.length > 0
                      ? fitbitStatus.scopes
                          .map((scope) =>
                            scope === "activity" ? "atividade" : "sono",
                          )
                          .join(", ")
                      : "nenhuma métrica"}
                    . A pessoa usuária pode conceder apenas parte das
                    permissões.
                  </p>
                  <div className="workout-actions">
                    <button
                      className="workout-primary-button"
                      type="button"
                      onClick={() => syncMutation.mutate()}
                      disabled={syncMutation.isPending || !localDate}
                    >
                      {syncMutation.isPending
                        ? "Sincronizando..."
                        : "Sincronizar data selecionada"}
                    </button>
                    <button
                      className="workout-secondary-button"
                      type="button"
                      onClick={() => disconnectMutation.mutate()}
                      disabled={disconnectMutation.isPending}
                    >
                      {disconnectMutation.isPending
                        ? "Removendo..."
                        : "Remover conexão local"}
                    </button>
                  </div>
                  <p className="workout-help">
                    Remover a conexão apaga a sessão protegida deste navegador.
                    Para revogar a autorização Fitbit, faça isso também nas
                    configurações de aplicativos conectados da sua conta Fitbit.
                  </p>
                </>
              )}
              {connectMutation.error && (
                <p className="workout-error" role="alert">
                  {connectMutation.error.message}
                </p>
              )}
              {disconnectMutation.error && (
                <p className="workout-error" role="alert">
                  {disconnectMutation.error.message}
                </p>
              )}
              {syncMutation.error && (
                <p className="workout-error" role="alert">
                  {syncMutation.error.message}
                </p>
              )}
              {syncMutation.data && (
                <p className="workout-notice" role="status">
                  {syncMessage(syncMutation.data)}
                </p>
              )}
            </section>

            <section className="workout-panel">
              <div className="workout-panel-heading">
                <div>
                  <p className="workout-eyebrow">REGISTRO DIÁRIO</p>
                  <h2>Atividade e sono</h2>
                </div>
                <label className="workout-date-label">
                  Data
                  <input
                    type="date"
                    value={localDate}
                    onChange={(event) => {
                      setLocalDate(event.target.value);
                      setNotice("");
                      syncMutation.reset();
                    }}
                  />
                </label>
              </div>

              {logQuery.isLoading && (
                <p className="workout-status" role="status">
                  Carregando registros...
                </p>
              )}
              {logQuery.error && (
                <div className="workout-error" role="alert">
                  <p>{logQuery.error.message}</p>
                  <button
                    type="button"
                    onClick={() => void logQuery.refetch()}
                    disabled={logQuery.isFetching}
                  >
                    {logQuery.isFetching ? "Atualizando..." : "Tentar novamente"}
                  </button>
                </div>
              )}
              {logQuery.data && (
                <div className="workout-metrics-grid">
                  <article className="workout-metric">
                    <span>Passos</span>
                    <strong>{displayMetric(logQuery.data.steps)}</strong>
                    <small>{metricSourceLabel(logQuery.data.stepsSource)}</small>
                  </article>
                  <article className="workout-metric">
                    <span>Calorias totais Fitbit · kcal</span>
                    <strong>
                      {displayMetric(logQuery.data.caloriesBurnedKcal)}
                    </strong>
                    <small>
                      {metricSourceLabel(logQuery.data.caloriesSource)}
                    </small>
                  </article>
                  <article className="workout-metric">
                    <span>Sono registrado</span>
                    <strong>{displaySleep(logQuery.data.sleepMinutes)}</strong>
                    <small>{metricSourceLabel(logQuery.data.sleepSource)}</small>
                  </article>
                </div>
              )}
              {logQuery.data === null && !logQuery.isLoading && (
                <p className="workout-empty">
                  Nenhum dado salvo nesta data. Se o Fitbit estiver desconectado,
                  você pode preencher uma entrada manual abaixo.
                </p>
              )}
              {logQuery.isFetching && !logQuery.isLoading && (
                <p className="workout-refreshing" role="status">
                  Atualizando registros...
                </p>
              )}
              <p className="workout-help">
                O Fitbit informa `caloriesOut` como total diário estimado, que
                inclui gasto em repouso; este campo não representa apenas
                calorias de exercícios. Os dados dependem das permissões e dos
                registros disponíveis no Fitbit.
              </p>
            </section>

            {!statusQuery.isLoading && !isFitbitConnected && (
              <section className="workout-panel">
                <p className="workout-eyebrow">ENTRADA MANUAL</p>
                <h2>Registrar sem Fitbit</h2>
                <p>
                  Preencha apenas os campos que conhece. O Prato não estima
                  valores ausentes.
                </p>
                <form className="workout-manual-form" onSubmit={saveManualEntry}>
                  <label>
                    Passos
                    <input
                      type="number"
                      min="0"
                      max="200000"
                      step="1"
                      inputMode="numeric"
                      value={stepsInput}
                      onChange={(event) => setStepsInput(event.target.value)}
                    />
                  </label>
                  <label>
                    Calorias gastas · kcal
                    <input
                      type="number"
                      min="0"
                      max="50000"
                      step="any"
                      inputMode="decimal"
                      value={caloriesInput}
                      onChange={(event) => setCaloriesInput(event.target.value)}
                    />
                  </label>
                  <label>
                    Sono · minutos
                    <input
                      type="number"
                      min="0"
                      max="1440"
                      step="1"
                      inputMode="numeric"
                      value={sleepInput}
                      onChange={(event) => setSleepInput(event.target.value)}
                    />
                  </label>
                  <button
                    className="workout-primary-button"
                    type="submit"
                    disabled={saveManualMutation.isPending || !localDate}
                  >
                    {saveManualMutation.isPending
                      ? "Salvando..."
                      : "Salvar entrada manual"}
                  </button>
                </form>
                {notice && (
                  <p className="workout-notice" role="status">
                    {notice}
                  </p>
                )}
                {saveManualMutation.error && (
                  <p className="workout-error" role="alert">
                    {saveManualMutation.error.message}
                  </p>
                )}
              </section>
            )}
          </>
        )}

        <section className="workout-panel">
          <p className="workout-eyebrow">TREINOS EM VÍDEO · PREMIUM</p>
          <h2>Biblioteca de treinos</h2>
          <p>
            Ainda não há vídeos próprios nem uma fonte de mídia licenciada
            configurados. Para não exibir conteúdo de terceiros sem autorização,
            mostramos apenas prévias de roteiros originais; nenhum player falso
            ou link externo é usado.
          </p>
          <div className="workout-routines">
            {routines.map((routine) => (
              <article className="workout-routine-card" key={routine.id}>
                <span className="workout-premium-badge">Premium</span>
                <h3>{routine.title}</h3>
                <p>{routine.summary}</p>
                <small>Duração aproximada: {routine.durationMinutes} min</small>
              </article>
            ))}
          </div>
          <div className="workout-max-notice">
            <strong>Treino personalizado · Max</strong>
            <p>
              Planos personalizados são reservados ao Max e não são gerados
              nesta etapa.
            </p>
            {personalizedAccess.isLoading && (
              <p role="status">Verificando acesso Max...</p>
            )}
            {personalizedAccess.error && (
              <p className="workout-error" role="alert">
                {personalizedAccess.error.message}
              </p>
            )}
            {!personalizedAccess.hasAccess &&
              !personalizedAccess.isLoading &&
              !personalizedAccess.error && (
              <button
                className="workout-primary-link"
                type="button"
                onClick={() => setUpgradeModalOpen(true)}
              >
                Ver benefícios Max
              </button>
              )}
          </div>
        </section>

        <p className="workout-disclaimer">
          Informações de atividade e sono são registros, não uma avaliação de
          saúde. Os roteiros próprios são gerais e não substituem orientação
          profissional individual.
        </p>
      </main>
      {upgradeModalOpen && (
        <UpgradeModal
          feature="workout-personalized"
          requiredPlan="max"
          onClose={() => setUpgradeModalOpen(false)}
        />
      )}
    </div>
  );
}

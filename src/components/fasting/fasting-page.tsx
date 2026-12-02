"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fastingProtocols } from "@/constants/fasting-protocols";
import {
  useFastingDashboard,
  useFinishFasting,
  useStartFasting,
} from "@/features/fasting/hooks/use-fasting";
import { useEntitlement } from "@/features/entitlements/hooks/use-entitlement";
import { UpgradeModal } from "@/components/entitlements/upgrade-modal";
import type {
  FastingProtocolId,
  FastingSession,
} from "@/types/fasting";
import { FastingNavigation } from "@/components/fasting/fasting-navigation";

function formatDuration(milliseconds: number): string {
  const seconds = Math.floor(Math.max(0, milliseconds) / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;
  return [hours, minutes, remainingSeconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

function formatTimestamp(timestamp: FastingSession["startedAt"]): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(timestamp.toDate());
}

function getSessionDuration(session: FastingSession): string {
  if (!session.endedAt) return "Sem horário de encerramento";
  return formatDuration(
    session.endedAt.toMillis() - session.startedAt.toMillis(),
  );
}

export function FastingPage() {
  const { authSession, fastingQuery } = useFastingDashboard();
  const startMutation = useStartFasting();
  const finishMutation = useFinishFasting();
  const fastingAccess = useEntitlement("fasting-premium");
  const [selectedProtocolId, setSelectedProtocolId] =
    useState<FastingProtocolId | null>(null);
  const [clockNow, setClockNow] = useState<number | null>(null);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const activeSession = fastingQuery.data?.activeSession ?? null;
  const activeProtocol = activeSession
    ? fastingProtocols.find(
        (protocol) => protocol.id === activeSession.protocolId,
      )
    : undefined;

  useEffect(() => {
    if (!activeSession) {
      setClockNow(null);
      return;
    }

    setClockNow(Date.now());
    const interval = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [activeSession?.id]);

  const elapsedMs =
    activeSession && clockNow !== null
      ? Math.max(0, clockNow - activeSession.startedAt.toMillis())
      : null;
  const targetMs = activeProtocol
    ? activeProtocol.fastingHours * 60 * 60 * 1000
    : 0;
  const remainingMs =
    elapsedMs === null ? null : Math.max(0, targetMs - elapsedMs);
  const progress =
    elapsedMs === null || targetMs === 0
      ? 0
      : Math.min(100, Math.round((elapsedMs / targetMs) * 100));
  const selectedProtocol = fastingProtocols.find(
    (protocol) => protocol.id === selectedProtocolId,
  );

  return (
    <div className="fasting-shell">
      <FastingNavigation />
      <main className="fasting-main">
        <p className="fasting-eyebrow">JANELA ALIMENTAR</p>
        <h1>Jejum</h1>
        <p className="fasting-intro">
          Acompanhe o tempo do protocolo escolhido e consulte seus registros
          anteriores.
        </p>

        {authSession.isLoading && (
          <p className="fasting-status" role="status">
            Carregando sua sessão...
          </p>
        )}
        {authSession.error && (
          <div className="fasting-error" role="alert">
            <p>{authSession.error.message}</p>
            <button type="button" onClick={() => void authSession.refetch()}>
              Tentar novamente
            </button>
          </div>
        )}
        {!authSession.isLoading &&
          !authSession.error &&
          !authSession.data && (
            <section className="fasting-empty">
              <p>Entre na sua conta para acompanhar seus jejuns.</p>
              <Link href="/login">Entrar</Link>
            </section>
          )}

        {authSession.data && fastingQuery.isLoading && (
          <p className="fasting-status" role="status">
            Carregando jejum e histórico...
          </p>
        )}
        {fastingQuery.error && (
          <div className="fasting-error" role="alert">
            <p>{fastingQuery.error.message}</p>
            <button
              type="button"
              onClick={() => void fastingQuery.refetch()}
              disabled={fastingQuery.isFetching}
            >
              {fastingQuery.isFetching ? "Atualizando..." : "Tentar novamente"}
            </button>
          </div>
        )}
        {fastingQuery.isFetching && !fastingQuery.isLoading && (
          <p className="fasting-refreshing" role="status">
            Atualizando...
          </p>
        )}

        {authSession.data && fastingQuery.data && (
          <div className="fasting-content">
            {activeSession ? (
              <section
                className="fasting-active-panel"
                aria-labelledby="fasting-active-title"
              >
                <div className="fasting-panel-heading">
                  <div>
                    <p className="fasting-eyebrow">JEJUM EM ANDAMENTO</p>
                    <h2 id="fasting-active-title">
                      {activeProtocol?.name ?? "Protocolo salvo"}
                    </h2>
                  </div>
                  <span className="fasting-active-badge">Ativo</span>
                </div>
                <p className="fasting-started-at">
                  Iniciado em {formatTimestamp(activeSession.startedAt)}
                </p>
                <div className="fasting-clock-grid" aria-live="polite">
                  <div>
                    <span>Tempo decorrido</span>
                    <strong>
                      {elapsedMs === null
                        ? "--:--:--"
                        : formatDuration(elapsedMs)}
                    </strong>
                  </div>
                  <div>
                    <span>
                      {remainingMs === 0
                        ? "Tempo planejado atingido"
                        : "Tempo restante"}
                    </span>
                    <strong>
                      {remainingMs === null
                        ? "--:--:--"
                        : remainingMs === 0
                          ? "Meta atingida"
                          : formatDuration(remainingMs)}
                    </strong>
                  </div>
                </div>
                <div
                  className="fasting-progress"
                  role="progressbar"
                  aria-label="Progresso do tempo planejado"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progress}
                >
                  <span style={{ width: `${progress}%` }} />
                </div>
                <p className="fasting-field-note">
                  Atingir o tempo planejado não encerra o registro; finalize
                  manualmente quando quiser.
                </p>
                <button
                  className="fasting-primary-button"
                  type="button"
                  onClick={() => finishMutation.mutate()}
                  disabled={finishMutation.isPending}
                >
                  {finishMutation.isPending
                    ? "Finalizando..."
                    : "Finalizar jejum"}
                </button>
              </section>
            ) : (
              <section
                className="fasting-panel"
                aria-labelledby="fasting-protocol-title"
              >
                <p className="fasting-eyebrow">ESCOLHA UM PROTOCOLO</p>
                <h2 id="fasting-protocol-title">Iniciar um jejum</h2>
                <div className="fasting-protocol-grid">
                  {fastingProtocols.map((protocol) => {
                    const isAvailable =
                      protocol.access === "free" || fastingAccess.hasAccess;
                    const isSelected = selectedProtocolId === protocol.id;
                    return (
                      <button
                        className={`fasting-protocol-card${isSelected ? " is-selected" : ""}`}
                        type="button"
                        key={protocol.id}
                        aria-pressed={isSelected}
                        disabled={
                          startMutation.isPending ||
                          (protocol.access === "premium" &&
                            fastingAccess.isLoading)
                        }
                        onClick={() => {
                          setSelectedProtocolId(protocol.id);
                          startMutation.reset();
                          if (
                            protocol.access === "premium" &&
                            !fastingAccess.isLoading &&
                            !fastingAccess.error &&
                            !fastingAccess.hasAccess
                          ) {
                            setUpgradeModalOpen(true);
                          }
                        }}
                      >
                        <span className="fasting-protocol-heading">
                          <strong>{protocol.name}</strong>
                          <small>
                            {protocol.access === "free"
                              ? "Grátis"
                              : isAvailable
                                ? "Premium · disponível"
                                : "Premium"}
                          </small>
                        </span>
                        <span>{protocol.description}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="fasting-field-note">
                  O plano Free inclui 16:8. Os demais protocolos exigem acesso
                  Premium confirmado pelo serviço.
                </p>
                {fastingAccess.error && (
                  <div className="fasting-error" role="alert">
                    <p>
                      {fastingAccess.error.message} Protocolos Premium
                      permanecem bloqueados.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        void fastingAccess.entitlementQuery.refetch()
                      }
                      disabled={fastingAccess.entitlementQuery.isFetching}
                    >
                      {fastingAccess.entitlementQuery.isFetching
                        ? "Verificando..."
                        : "Tentar novamente"}
                    </button>
                  </div>
                )}
                {fastingAccess.isLoading && authSession.data && (
                  <p className="fasting-status" role="status">
                    Verificando acesso aos protocolos Premium...
                  </p>
                )}
                <button
                  className="fasting-primary-button"
                  type="button"
                  onClick={() => {
                    if (selectedProtocol) {
                      startMutation.mutate(
                        selectedProtocol.id,
                      );
                    }
                  }}
                  disabled={
                    !selectedProtocol ||
                    (selectedProtocol.access === "premium" &&
                      !fastingAccess.hasAccess) ||
                    startMutation.isPending
                  }
                >
                  {startMutation.isPending ? "Iniciando..." : "Iniciar jejum"}
                </button>
              </section>
            )}

            {startMutation.error && (
              <p className="fasting-error-text" role="alert">
                {startMutation.error.message}
              </p>
            )}
            {finishMutation.error && (
              <p className="fasting-error-text" role="alert">
                {finishMutation.error.message}
              </p>
            )}
            {startMutation.isSuccess && activeSession && (
              <p className="fasting-success" role="status">
                Jejum iniciado com sucesso.
              </p>
            )}
            {finishMutation.isSuccess && !activeSession && (
              <p className="fasting-success" role="status">
                Jejum finalizado e salvo no histórico.
              </p>
            )}

            <section
              className="fasting-panel"
              aria-labelledby="fasting-history-title"
            >
              <div className="fasting-panel-heading">
                <div>
                  <p className="fasting-eyebrow">SEUS REGISTROS</p>
                  <h2 id="fasting-history-title">Histórico recente</h2>
                </div>
                <span className="fasting-history-count">
                  Últimos {fastingQuery.data.history.length}
                </span>
              </div>
              {fastingQuery.data.history.length === 0 ? (
                <div className="fasting-empty-history">
                  <p>Nenhum jejum finalizado ainda.</p>
                  <span>O próximo registro será exibido aqui.</span>
                </div>
              ) : (
                <ol className="fasting-history-list">
                  {fastingQuery.data.history.map((session) => {
                    const protocol = fastingProtocols.find(
                      (item) => item.id === session.protocolId,
                    );
                    return (
                      <li key={session.id}>
                        <div>
                          <strong>{protocol?.name ?? "Protocolo"}</strong>
                          <time dateTime={session.startedAt.toDate().toISOString()}>
                            Iniciado em {formatTimestamp(session.startedAt)}
                          </time>
                          {session.endedAt && (
                            <time
                              dateTime={session.endedAt.toDate().toISOString()}
                            >
                              Finalizado em {formatTimestamp(session.endedAt)}
                            </time>
                          )}
                        </div>
                        <span>{getSessionDuration(session)}</span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
            <p className="fasting-disclaimer">
              Este timer registra horários escolhidos por você; não recomenda
              jejum nem substitui orientação profissional.
            </p>
            {upgradeModalOpen && (
              <UpgradeModal
                feature="fasting-premium"
                requiredPlan="premium"
                onClose={() => setUpgradeModalOpen(false)}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}

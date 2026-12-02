"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { getLocalDiaryDate } from "@/features/diary/date";
import {
  useAiCoachContext,
  useAiCoachStatus,
  useSendAiCoachMessage,
} from "@/features/ai-coach/hooks/use-ai-coach";
import type { AiCoachMessage } from "@/types/ai-coach";
import { UpgradeModal } from "@/components/entitlements/upgrade-modal";

function formatResetTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "meia-noite UTC";
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(date);
}

function formatAmount(value: number | null, unit: string): string {
  return value === null
    ? "sem dados"
    : `${new Intl.NumberFormat("pt-BR", {
        maximumFractionDigits: 1,
      }).format(value)} ${unit}`;
}

function keepRecentMessages(messages: AiCoachMessage[]): AiCoachMessage[] {
  const recent = messages.slice(-40);
  if (recent[0]?.role === "assistant") recent.shift();
  return recent;
}

export function AiCoachChat() {
  const [localDate, setLocalDate] = useState("");
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<AiCoachMessage[]>([]);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const { authSession, statusQuery } = useAiCoachStatus();
  const status = statusQuery.data;
  const canChat = Boolean(status?.hasMaxAccess && status.configured);
  const contextQuery = useAiCoachContext(localDate, canChat);
  const sendMutation = useSendAiCoachMessage();

  useEffect(() => {
    setLocalDate(getLocalDiaryDate());
  }, []);

  function changeDate(value: string) {
    setLocalDate(value);
    setMessages([]);
    sendMutation.reset();
  }

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = draft.trim();
    const context = contextQuery.data;
    if (!content || !context || sendMutation.isPending) return;

    const userMessage = { role: "user" as const, content };
    const nextMessages = [...messages, userMessage];
    const requestMessages = [...messages.slice(-10), userMessage];
    setMessages(keepRecentMessages(nextMessages));
    setDraft("");
    sendMutation.mutate(
      { messages: requestMessages, context },
      {
        onSuccess: ({ reply }) => {
          setMessages((current) => [
            ...current,
            { role: "assistant", content: reply },
          ]);
        },
        onError: () => {
          setMessages((current) => current.slice(0, -1));
          setDraft(content);
        },
      },
    );
  }

  const canSubmit =
    Boolean(contextQuery.data) &&
    draft.trim().length > 0 &&
    !sendMutation.isPending &&
    (status?.quota?.remaining ?? 0) > 0;

  return (
    <div className="ai-coach-shell">
      <header className="ai-coach-header">
        <Link className="ai-coach-brand" href="/ai-coach">
          prato<span>.</span>
        </Link>
        <nav aria-label="Navegação do AI Coach">
          <Link aria-current="page" href="/ai-coach">
            AI Coach · Max
          </Link>
          <Link href="/gamification">Gamificação · Premium</Link>
          <Link href="/diary">Diário</Link>
          <Link href="/goals">Metas</Link>
          <Link href="/settings">Configurações</Link>
          <Link href="/tracking">Acompanhamento</Link>
        </nav>
      </header>

      <main className="ai-coach-main">
        <p className="ai-coach-eyebrow">ASSISTENTE DE HÁBITOS</p>
        <h1>AI Coach</h1>
        <p className="ai-coach-intro">
          Converse sobre hábitos alimentares com respostas informativas que
          consideram seus dados do dia selecionado, quando disponíveis.
        </p>

        {authSession.isLoading && (
          <p className="ai-coach-status" role="status">
            Verificando sua sessão...
          </p>
        )}
        {authSession.error && (
          <p className="ai-coach-error" role="alert">
            Não foi possível verificar sua sessão. Entre novamente.
          </p>
        )}
        {!authSession.isLoading && !authSession.data && (
          <section className="ai-coach-gate">
            <h2>Entre na sua conta</h2>
            <p>O AI Coach usa suas metas e registros privados somente após sua autenticação.</p>
            <Link className="ai-coach-primary-link" href="/login">
              Entrar
            </Link>
          </section>
        )}

        {authSession.data && (
          <>
            {statusQuery.isLoading && (
              <p className="ai-coach-status" role="status">
                Verificando seu acesso...
              </p>
            )}
            {statusQuery.error && (
              <div className="ai-coach-error-block" role="alert">
                <p>{statusQuery.error.message}</p>
                <button
                  type="button"
                  onClick={() => void statusQuery.refetch()}
                  disabled={statusQuery.isFetching}
                >
                  {statusQuery.isFetching ? "Verificando..." : "Tentar novamente"}
                </button>
              </div>
            )}

            {status && !status.hasMaxAccess && (
              <section className="ai-coach-gate" role="status">
                <span className="ai-coach-badge">Max</span>
                <h2>Acesso exclusivo Max</h2>
                <p>
                  {status.message ??
                    "O AI Coach exige uma confirmação Max feita por um serviço confiável."}
                </p>
                <p>
                  O acesso é concedido somente por uma autorização Max
                  confirmada no servidor.
                </p>
                <button
                  className="ai-coach-primary-link"
                  type="button"
                  onClick={() => setUpgradeModalOpen(true)}
                >
                  Ver benefícios Max
                </button>
              </section>
            )}

            {status?.hasMaxAccess && !status.configured && (
              <section className="ai-coach-gate" role="status">
                <h2>Serviço não configurado</h2>
                <p>
                  {status.message ??
                    "O AI Coach precisa de uma chave Gemini configurada no servidor."}
                </p>
              </section>
            )}

            {status?.hasMaxAccess && status.configured && (
              <>
                <section className="ai-coach-context-panel">
                  <div className="ai-coach-context-heading">
                    <div>
                      <p className="ai-coach-eyebrow">CONTEXTO DA CONVERSA</p>
                      <h2>Seus dados</h2>
                    </div>
                    <label className="ai-coach-date-label">
                      Ingestão de
                      <input
                        type="date"
                        value={localDate}
                        onChange={(event) => changeDate(event.target.value)}
                        disabled={sendMutation.isPending}
                      />
                    </label>
                  </div>
                  {contextQuery.isLoading && (
                    <p className="ai-coach-status" role="status">
                      Carregando perfil, metas e diário...
                    </p>
                  )}
                  {contextQuery.error && (
                    <div className="ai-coach-error-block" role="alert">
                      <p>{contextQuery.error.message}</p>
                      <button
                        type="button"
                        onClick={() => void contextQuery.refetch()}
                        disabled={contextQuery.isFetching}
                      >
                        {contextQuery.isFetching
                          ? "Atualizando..."
                          : "Tentar novamente"}
                      </button>
                    </div>
                  )}
                  {contextQuery.data && (
                    <div className="ai-coach-context-summary">
                      <p>
                        {contextQuery.data.profile
                          ? "Perfil e metas disponíveis."
                          : "Perfil e metas não cadastrados; o coach não presumirá esses valores."}
                      </p>
                      {contextQuery.data.target && (
                        <p>
                          Metas:{" "}
                          {formatAmount(
                            contextQuery.data.target.dailyCaloriesKcal,
                            "kcal",
                          )}
                          , proteína{" "}
                          {formatAmount(
                            contextQuery.data.target.proteinGrams,
                            "g",
                          )}
                          , carboidratos{" "}
                          {formatAmount(
                            contextQuery.data.target.carbohydrateGrams,
                            "g",
                          )}
                          , gorduras{" "}
                          {formatAmount(
                            contextQuery.data.target.fatGrams,
                            "g",
                          )}
                          .
                        </p>
                      )}
                      <p>
                        Ingestão:{" "}
                        {formatAmount(
                          contextQuery.data.intake.caloriesKcal,
                          "kcal",
                        )}
                        , proteína{" "}
                        {formatAmount(
                          contextQuery.data.intake.proteinGrams,
                          "g",
                        )}
                        , carboidratos{" "}
                        {formatAmount(
                          contextQuery.data.intake.carbohydrateGrams,
                          "g",
                        )}
                        , gorduras{" "}
                        {formatAmount(
                          contextQuery.data.intake.fatGrams,
                          "g",
                        )}
                        .
                      </p>
                      <p>
                        {contextQuery.data.intake.meals.length > 0
                          ? `${contextQuery.data.intake.meals.reduce((total, meal) => total + meal.foods.length, 0)} alimento(s) no diário.`
                          : "Nenhum alimento registrado nesta data."}
                      </p>
                    </div>
                  )}
                  {status.quota && (
                    <div className="ai-coach-quota">
                      Cota diária: {status.quota.remaining} de{" "}
                      {status.quota.limit} respostas restantes; reinicia às{" "}
                      {formatResetTime(status.quota.resetsAt)} UTC.
                      <small>
                        Contagem observada nesta instância do servidor.
                      </small>
                    </div>
                  )}
                </section>

                <section className="ai-coach-chat-panel" aria-label="Conversa com AI Coach">
                  {messages.length === 0 ? (
                    <p className="ai-coach-empty">
                      Faça uma pergunta sobre seus hábitos ou metas. As respostas
                      são informativas e não substituem orientação profissional.
                    </p>
                  ) : (
                    <div className="ai-coach-messages" aria-live="polite">
                      {messages.map((message, index) => (
                        <article
                          className={`ai-coach-message ai-coach-message-${message.role}`}
                          key={`${index}-${message.role}`}
                        >
                          <span>
                            {message.role === "user" ? "Você" : "AI Coach"}
                          </span>
                          <p>{message.content}</p>
                        </article>
                      ))}
                    </div>
                  )}
                  {sendMutation.isPending && (
                    <p className="ai-coach-status" role="status">
                      Preparando uma resposta...
                    </p>
                  )}
                  {sendMutation.error && (
                    <p className="ai-coach-error" role="alert">
                      {sendMutation.error.message}
                    </p>
                  )}
                  {(status.quota?.remaining ?? 0) === 0 && (
                    <p className="ai-coach-warning" role="status">
                      Você atingiu a cota diária de respostas.
                    </p>
                  )}
                  <form className="ai-coach-form" onSubmit={sendMessage}>
                    <label htmlFor="ai-coach-message">
                      Sua pergunta
                    </label>
                    <textarea
                      id="ai-coach-message"
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      maxLength={1_200}
                      rows={3}
                      placeholder="Escreva sua pergunta..."
                      disabled={!contextQuery.data || sendMutation.isPending}
                    />
                    <div className="ai-coach-form-footer">
                      <small>
                        {draft.length}/1.200 · Até 3 parágrafos por resposta
                      </small>
                      <button
                        className="ai-coach-primary-button"
                        type="submit"
                        disabled={!canSubmit}
                      >
                        {sendMutation.isPending ? "Enviando..." : "Enviar"}
                      </button>
                    </div>
                  </form>
                </section>

                <p className="ai-coach-privacy-note">
                  Ao enviar, sua pergunta, o perfil/metas cadastrados e os
                  alimentos e totais nutricionais da data selecionada serão
                  processados pelo Gemini. O Prato não salva o histórico da
                  conversa; ele fica apenas nesta página enquanto aberta.
                </p>
              </>
            )}
          </>
        )}

        <p className="ai-coach-disclaimer">
          O AI Coach não diagnostica, prescreve tratamentos ou substitui
          nutricionistas e outros profissionais de saúde.
        </p>
      </main>
      {upgradeModalOpen && (
        <UpgradeModal
          feature="ai-coach"
          requiredPlan="max"
          onClose={() => setUpgradeModalOpen(false)}
        />
      )}
    </div>
  );
}

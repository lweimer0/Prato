"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { GamificationNavigation } from "@/components/gamification/gamification-navigation";
import { getLocalDiaryDate, shiftDiaryDate } from "@/features/diary/date";
import { useGamification } from "@/features/gamification/hooks/use-gamification";
import { getDailyFoodEntries } from "@/services/diary.service";
import { useQuery } from "@tanstack/react-query";
import { gamificationMilestones } from "@/types/gamification";
import { UpgradeModal } from "@/components/entitlements/upgrade-modal";

function formatNumber(value: number): string {
  return new Intl.NumberFormat("pt-BR").format(value);
}

export function GamificationPage() {
  const [localDate, setLocalDate] = useState("");
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const {
    authSession,
    statusQuery,
    recordsQuery,
    awardMutation,
    hasPremiumAccess,
  } = useGamification(localDate);
  const uid = authSession.data?.uid;
  const diaryQuery = useQuery({
    queryKey: ["gamification", "diary", uid ?? null, localDate],
    queryFn: () => {
      if (!uid) throw new Error("Entre na sua conta para consultar seu diário.");
      return getDailyFoodEntries(localDate, uid);
    },
    enabled: Boolean(uid && hasPremiumAccess && localDate),
  });

  useEffect(() => {
    setLocalDate(getLocalDiaryDate());
  }, []);

  const records = recordsQuery.data ?? [];
  const progress = useMemo(() => {
    const recordedDates = new Set(records.map((record) => record.date));
    const recentDays = localDate
      ? Array.from({ length: 7 }, (_, index) =>
          shiftDiaryDate(localDate, -index),
        )
      : [];
    return {
      totalDays: records.length,
      totalPoints: records.reduce((total, record) => total + record.points, 0),
      recentDays: recentDays.filter((date) => recordedDates.has(date)).length,
      recordedToday: Boolean(localDate && recordedDates.has(localDate)),
    };
  }, [localDate, records]);
  const nextMilestone = gamificationMilestones.find(
    (milestone) => milestone > progress.totalDays,
  );

  function recordToday() {
    awardMutation.mutate();
  }

  return (
    <div className="gamification-shell">
      <GamificationNavigation />
      <main className="gamification-main">
        <p className="gamification-eyebrow">PROGRESSO PESSOAL</p>
        <h1>Pequenas constâncias, sem pressão</h1>
        <p className="gamification-intro">
          Os pontos reconhecem dias em que você registrou alimentos no diário.
          Não há punições por pausas nem recompensas por restrição alimentar,
          jejum ou perda de peso.
        </p>

        {authSession.isLoading && (
          <p className="gamification-status" role="status">
            Verificando sua sessão...
          </p>
        )}
        {authSession.error && (
          <div className="gamification-error" role="alert">
            <p>{authSession.error.message}</p>
            <button type="button" onClick={() => void authSession.refetch()}>
              Tentar novamente
            </button>
          </div>
        )}
        {!authSession.isLoading &&
          !authSession.error &&
          !authSession.data && (
            <section className="gamification-panel">
              <h2>Entre na sua conta</h2>
              <p>Seu progresso é privado e salvo na sua conta.</p>
              <Link className="gamification-button" href="/login">
                Entrar
              </Link>
            </section>
          )}

        {authSession.data && statusQuery.isLoading && (
          <p className="gamification-status" role="status">
            Verificando seu acesso...
          </p>
        )}
        {authSession.data && statusQuery.error && (
          <div className="gamification-error" role="alert">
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
        {statusQuery.data && !hasPremiumAccess && (
          <section className="gamification-panel" role="status">
            <span className="gamification-badge">Premium</span>
            <h2>Acesso exclusivo Premium</h2>
            <p>
              {statusQuery.data.message ??
                "A gamificação ainda não está liberada para esta conta."}
            </p>
            <p>
              O acesso só é liberado por uma autorização confiável; esta tela
              não ativa recursos pagos por conta própria.
            </p>
            <button
              className="gamification-button"
              type="button"
              onClick={() => setUpgradeModalOpen(true)}
            >
              Ver benefícios Premium
            </button>
          </section>
        )}

        {authSession.data && hasPremiumAccess && (
          <>
            {recordsQuery.isLoading && (
              <p className="gamification-status" role="status">
                Carregando seu progresso...
              </p>
            )}
            {recordsQuery.error && (
              <div className="gamification-error" role="alert">
                <p>{recordsQuery.error.message}</p>
                <button
                  type="button"
                  onClick={() => void recordsQuery.refetch()}
                  disabled={recordsQuery.isFetching}
                >
                  {recordsQuery.isFetching ? "Atualizando..." : "Tentar novamente"}
                </button>
              </div>
            )}
            {recordsQuery.data && !recordsQuery.error && (
              <section className="gamification-stats" aria-label="Seu progresso">
                <article>
                  <span>Pontos</span>
                  <strong>{formatNumber(progress.totalPoints)}</strong>
                  <small>10 por dia com diário registrado</small>
                </article>
                <article>
                  <span>Dias registrados</span>
                  <strong>{formatNumber(progress.totalDays)}</strong>
                  <small>Sem sequência obrigatória</small>
                </article>
                <article>
                  <span>Últimos 7 dias</span>
                  <strong>{formatNumber(progress.recentDays)} / 7</strong>
                  <small>Somente dias com registros no diário</small>
                </article>
              </section>
            )}
            {recordsQuery.data && !recordsQuery.error && (
              <section className="gamification-panel">
                <div className="gamification-panel-heading">
                  <div>
                    <p className="gamification-eyebrow">MARCOS PESSOAIS</p>
                    <h2>Seu ritmo, no seu tempo</h2>
                  </div>
                  {nextMilestone && (
                    <span className="gamification-next">
                      Próximo marco: {nextMilestone} dias
                    </span>
                  )}
                </div>
                <div className="gamification-milestones">
                  {gamificationMilestones.map((milestone) => {
                    const earned = progress.totalDays >= milestone;
                    return (
                      <article
                        className={earned ? "is-earned" : ""}
                        key={milestone}
                      >
                        <span aria-hidden="true">{earned ? "✓" : "○"}</span>
                        <strong>{milestone} dias</strong>
                        <small>
                          {earned ? "Marco alcançado" : "Dias com diário"}
                        </small>
                      </article>
                    );
                  })}
                </div>
                {records.length === 0 && (
                  <p className="gamification-empty">
                    Seu primeiro marco pode começar quando quiser. Registre um
                    alimento no diário de hoje para contabilizar esse dia.
                  </p>
                )}
              </section>
            )}

            <section className="gamification-panel">
              <p className="gamification-eyebrow">HOJE · {localDate}</p>
              <h2>Reconhecer o registro de hoje</h2>
              {diaryQuery.isLoading && (
                <p className="gamification-status" role="status">
                  Conferindo seu diário...
                </p>
              )}
              {diaryQuery.error && (
                <div className="gamification-error" role="alert">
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
              {diaryQuery.data && diaryQuery.data.length === 0 && (
                <p>
                  Ainda não há alimentos registrados no diário para hoje. Não
                  precisa mudar seus hábitos para ganhar pontos.
                </p>
              )}
              {diaryQuery.data && diaryQuery.data.length > 0 && (
                <>
                  <p>
                    O diário tem {formatNumber(diaryQuery.data.length)} registro(s)
                    para hoje.
                  </p>
                  {progress.recordedToday ? (
                    <p className="gamification-success" role="status">
                      Este dia já foi contabilizado. Consultas repetidas não
                      adicionam pontos novamente.
                    </p>
                  ) : (
                    <button
                      className="gamification-button"
                      type="button"
                      onClick={recordToday}
                      disabled={awardMutation.isPending || recordsQuery.isLoading}
                    >
                      {awardMutation.isPending
                        ? "Registrando..."
                        : "Contabilizar hoje · +10 pontos"}
                    </button>
                  )}
                </>
              )}
              {awardMutation.error && (
                <p className="gamification-error" role="alert">
                  {awardMutation.error.message}
                </p>
              )}
              {awardMutation.data?.awarded && (
                <p className="gamification-success" role="status">
                  Dia contabilizado: +10 pontos. Seu progresso foi salvo.
                </p>
              )}
              {awardMutation.data && !awardMutation.data.awarded && (
                <p className="gamification-status" role="status">
                  {awardMutation.data.hasDiaryEntries
                    ? "Este dia já estava contabilizado; nenhum ponto foi duplicado."
                    : "Nenhum registro do diário foi encontrado para hoje."}
                </p>
              )}
            </section>
          </>
        )}

        <p className="gamification-note">
          Os pontos contam somente registros do seu diário, uma vez por data.
          São um recurso lúdico, não uma medida de saúde ou recomendação
          nutricional.
        </p>
      </main>
      {upgradeModalOpen && (
        <UpgradeModal
          feature="gamification"
          requiredPlan="premium"
          onClose={() => setUpgradeModalOpen(false)}
        />
      )}
    </div>
  );
}

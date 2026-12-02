"use client";

import { useState } from "react";
import Link from "next/link";
import {
  SettingsDeletionError,
  USER_DATA_COLLECTIONS,
} from "@/services/settings.service";
import { authService } from "@/services/auth.service";
import { useSettings } from "@/features/settings/hooks/use-settings";
import type {
  SettingsReauthentication,
  UserDataExport,
} from "@/types/settings";
import { SettingsNavigation } from "@/components/settings/settings-navigation";

type ExportSummary = {
  complete: boolean;
  documentCount: number;
  errors: UserDataExport["errors"];
  excludedFieldCount: number;
};

function downloadExport(report: UserDataExport): void {
  const blob = new Blob([JSON.stringify(report, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `prato-meus-dados-${report.exportedAt.slice(0, 10)}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

function countDocuments(report: UserDataExport): number {
  const collectionCount = Object.values(report.firestore.collections).reduce(
    (total, collection) => total + collection.documents.length,
    0,
  );
  return collectionCount + (report.firestore.rootDocument ? 1 : 0);
}

function providerLabel(providerId: string): string {
  if (providerId === "password") return "E-mail e senha";
  if (providerId === "google.com") return "Google";
  if (providerId === "apple.com") return "Apple";
  return providerId;
}

export function SettingsPage() {
  const { authSession, exportMutation, deleteMutation } = useSettings();
  const [exportSummary, setExportSummary] = useState<ExportSummary | null>(null);
  const [downloadError, setDownloadError] = useState("");
  const [password, setPassword] = useState("");
  const [reauthenticationError, setReauthenticationError] = useState("");
  const [reauthenticationPending, setReauthenticationPending] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [deletionSucceeded, setDeletionSucceeded] = useState(false);

  const user = authSession.data;
  const providerIds = new Set(
    user?.providerData.map((provider) => provider.providerId) ?? [],
  );
  const canUsePassword = Boolean(user?.email && providerIds.has("password"));
  const canUseGoogle = providerIds.has("google.com");
  const canUseApple = providerIds.has("apple.com");
  const canConfirmDeletion =
    confirmation === "APAGAR" &&
    acknowledged &&
    !reauthenticationPending &&
    !deleteMutation.isPending;

  function startExport() {
    setExportSummary(null);
    setDownloadError("");
    exportMutation.mutate(undefined, {
      onSuccess: (report) => {
        setExportSummary({
          complete: report.complete,
          documentCount: countDocuments(report),
          errors: report.errors,
          excludedFieldCount: report.excluded.fields.length,
        });
        try {
          downloadExport(report);
        } catch {
          setDownloadError(
            "Os dados foram lidos, mas o navegador não conseguiu baixar o arquivo JSON.",
          );
        } finally {
          exportMutation.reset();
        }
      },
    });
  }

  async function startDeletion(reauthentication: SettingsReauthentication) {
    if (!canConfirmDeletion || !user) return;
    setDeletionSucceeded(false);
    setReauthenticationError("");
    setReauthenticationPending(true);
    try {
      await authService.reauthenticateAccount(user, reauthentication);
      deleteMutation.mutate(undefined, {
        onSuccess: () => {
          setDeletionSucceeded(true);
          setPassword("");
          setConfirmation("");
          setAcknowledged(false);
        },
        onError: () => setPassword(""),
      });
    } catch (error) {
      setPassword("");
      setReauthenticationError(
        error instanceof Error
          ? error.message
          : "Não foi possível revalidar sua identidade. Nenhum dado foi apagado.",
      );
    } finally {
      setReauthenticationPending(false);
    }
  }

  return (
    <div className="settings-shell">
      <SettingsNavigation />
      <main className="settings-main">
        <p className="settings-eyebrow">CONTA E PRIVACIDADE</p>
        <h1>Suas configurações</h1>
        <p className="settings-intro">
          Consulte os dados associados à sua conta, faça uma cópia em JSON ou
          solicite a exclusão permanente dos dados do Prato.
        </p>

        {authSession.isLoading && (
          <p className="settings-status" role="status">
            Verificando sua sessão...
          </p>
        )}
        {authSession.error && (
          <div className="settings-error" role="alert">
            <p>{authSession.error.message}</p>
            <button type="button" onClick={() => void authSession.refetch()}>
              Tentar novamente
            </button>
          </div>
        )}
        {!authSession.isLoading &&
          !authSession.error &&
          !user &&
          !deletionSucceeded && (
            <section className="settings-panel">
              <h2>Entre na sua conta</h2>
              <p>As configurações de privacidade são vinculadas à sua conta.</p>
              <Link className="settings-button" href="/login">
                Entrar
              </Link>
            </section>
          )}

        {deletionSucceeded && (
          <section className="settings-success" role="status">
            <h2>Conta excluída</h2>
            <p>
              O Firebase confirmou a exclusão da conta e os documentos
              conhecidos de <code>users/{user?.uid ?? "sua conta"}</code>.
              Você saiu do Prato.
            </p>
          </section>
        )}

        {user && !deletionSucceeded && (
          <>
            <section className="settings-panel">
              <p className="settings-eyebrow">SUA CONTA</p>
              <h2>Informações de acesso</h2>
              <dl className="settings-account-details">
                <div>
                  <dt>E-mail</dt>
                  <dd>{user.email ?? "Não informado"}</dd>
                </div>
                <div>
                  <dt>Provedores vinculados</dt>
                  <dd>
                    {user.providerData.length > 0
                      ? user.providerData
                          .map((provider) => providerLabel(provider.providerId))
                          .join(", ")
                      : "Não informado"}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="settings-panel">
              <p className="settings-eyebrow">LGPD · PORTABILIDADE</p>
              <h2>Exportar seus dados</h2>
              <p>
                Baixe em JSON os dados Firestore em{" "}
                <code>users/{user.uid}</code>, os metadados básicos da conta e
                um relatório de eventuais caminhos inacessíveis.
              </p>
              <p className="settings-muted">
                Inventário consultado: documento da conta e coleções{" "}
                {USER_DATA_COLLECTIONS.join(", ")}. Datas do Firestore são
                serializadas em ISO 8601. Campos com nomes de tokens, senhas,
                cookies, chaves ou segredos são omitidos e identificados no
                arquivo. Tokens Fitbit são mantidos em cookie HttpOnly e nunca
                entram na exportação.
              </p>
              <button
                className="settings-button"
                type="button"
                onClick={startExport}
                disabled={exportMutation.isPending}
              >
                {exportMutation.isPending
                  ? "Lendo seus dados..."
                  : "Baixar arquivo JSON"}
              </button>
              {exportMutation.error && (
                <p className="settings-error-text" role="alert">
                  {exportMutation.error.message}
                </p>
              )}
              {downloadError && (
                <p className="settings-error-text" role="alert">
                  {downloadError}
                </p>
              )}
              {exportSummary?.complete && (
                <p className="settings-success-text" role="status">
                  Exportação completa: {exportSummary.documentCount} documento(s)
                  incluídos. {exportSummary.excludedFieldCount} campo(s)
                  sensível(is) foram omitidos e listados no JSON.
                </p>
              )}
              {exportSummary && !exportSummary.complete && (
                <div className="settings-warning" role="alert">
                  <p>
                    O arquivo parcial foi baixado com{" "}
                    {exportSummary.documentCount} documento(s). Há{" "}
                    {exportSummary.errors.length} erro(s); consulte a lista no
                    próprio JSON e tente novamente para obter uma exportação
                    completa.
                  </p>
                  <ul>
                    {exportSummary.errors.map((error, index) => (
                      <li key={`${error.path}-${index}`}>
                        <code>{error.path}</code>: {error.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="settings-muted">
                O arquivo baixado pode conter dados pessoais. Guarde-o em local
                seguro e apague cópias que não precisar.
              </p>
            </section>

            <section className="settings-panel settings-danger-panel">
              <p className="settings-eyebrow">LGPD · DIREITO DE EXCLUSÃO</p>
              <h2>Apagar conta e dados</h2>
              <p>
                A ação exige nova autenticação e confirmação digitando{" "}
                <strong>APAGAR</strong>. Ela remove apenas{" "}
                <code>users/{user.uid}</code> e a conta Firebase correspondente.
              </p>
              <p className="settings-muted">
                Os dados são removidos em lotes de até 400 documentos. Se algum
                caminho falhar, a tela informará quantos documentos foram
                removidos e manterá a conta ativa para você tentar novamente.
                Se a exclusão do Firestore concluir mas o Firebase Authentication
                falhar, isso também será informado como exclusão parcial.
              </p>
              <p className="settings-muted">
                A sessão Fitbit deste navegador será limpa. A autorização dada
                diretamente ao Fitbit pode continuar ativa; revogue-a também
                nas configurações da sua conta Fitbit se desejar.
              </p>

              <label className="settings-confirm-label">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(event) => setAcknowledged(event.target.checked)}
                  disabled={
                    deleteMutation.isPending || reauthenticationPending
                  }
                />
                Entendo que a exclusão é permanente e não pode ser desfeita.
              </label>
              <label className="settings-field">
                Digite APAGAR para confirmar
                <input
                  type="text"
                  autoComplete="off"
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                  disabled={
                    deleteMutation.isPending || reauthenticationPending
                  }
                />
              </label>

              {canUsePassword && (
                <div className="settings-reauth">
                  <label className="settings-field">
                    Confirme sua senha
                    <input
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      disabled={
                        deleteMutation.isPending || reauthenticationPending
                      }
                    />
                  </label>
                  <button
                    className="settings-delete-button"
                    type="button"
                    onClick={() =>
                      startDeletion({ provider: "password", password })
                    }
                    disabled={
                      !canConfirmDeletion ||
                      !password ||
                      deleteMutation.isPending
                    }
                  >
                    {deleteMutation.isPending
                      ? "Excluindo..."
                      : reauthenticationPending
                        ? "Revalidando..."
                        : "Revalidar e apagar conta"}
                  </button>
                </div>
              )}
              {(canUseGoogle || canUseApple) && (
                <div className="settings-social-reauth">
                  {canUseGoogle && (
                    <button
                      className="settings-delete-button"
                      type="button"
                      onClick={() => startDeletion({ provider: "google" })}
                      disabled={!canConfirmDeletion}
                    >
                      Revalidar com Google e apagar
                    </button>
                  )}
                  {canUseApple && (
                    <button
                      className="settings-delete-button"
                      type="button"
                      onClick={() => startDeletion({ provider: "apple" })}
                      disabled={!canConfirmDeletion}
                    >
                      Revalidar com Apple e apagar
                    </button>
                  )}
                </div>
              )}
              {!canUsePassword && !canUseGoogle && !canUseApple && (
                <p className="settings-error-text" role="alert">
                  Esta conta não possui um provedor de reautenticação compatível
                  com a tela. Nenhum dado foi apagado.
                </p>
              )}

              {reauthenticationError && (
                <p className="settings-error-text" role="alert">
                  {reauthenticationError}
                </p>
              )}
              {deleteMutation.isPending && (
                <p className="settings-status" role="status">
                  Revalidando a identidade e removendo os dados da conta...
                </p>
              )}
              {deleteMutation.error && (
                <div className="settings-error" role="alert">
                  <p>{deleteMutation.error.message}</p>
                  {deleteMutation.error instanceof SettingsDeletionError && (
                    <>
                      {deleteMutation.error.deletedFirestoreDocuments > 0 && (
                        <p>
                          Documentos Firestore removidos antes da falha:{" "}
                          {deleteMutation.error.deletedFirestoreDocuments}.
                        </p>
                      )}
                      {deleteMutation.error.failedPaths.length > 0 && (
                        <ul>
                          {deleteMutation.error.failedPaths.map((path) => (
                            <li key={path}>{path}</li>
                          ))}
                        </ul>
                      )}
                    </>
                  )}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

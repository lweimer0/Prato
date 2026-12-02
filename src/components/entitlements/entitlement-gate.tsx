"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useEntitlement } from "@/features/entitlements/hooks/use-entitlement";
import type { EntitlementFeature } from "@/features/entitlements/entitlements";
import { UpgradeModal } from "@/components/entitlements/upgrade-modal";

export function EntitlementGate({
  feature,
  title,
  description,
  children,
}: {
  feature: EntitlementFeature;
  title: string;
  description: string;
  children: ReactNode;
}) {
  const access = useEntitlement(feature);
  const [modalOpen, setModalOpen] = useState(false);

  if (access.isLoading) {
    return (
      <main className="entitlement-gate">
        <p role="status">Verificando seu acesso...</p>
      </main>
    );
  }
  if (access.error) {
    return (
      <main className="entitlement-gate">
        <section className="entitlement-gate-panel" role="alert">
          <h1>Não foi possível verificar o acesso</h1>
          <p>{access.error.message}</p>
          <button
            type="button"
            onClick={() => void access.entitlementQuery.refetch()}
            disabled={access.entitlementQuery.isFetching}
          >
            {access.entitlementQuery.isFetching
              ? "Verificando..."
              : "Tentar novamente"}
          </button>
        </section>
      </main>
    );
  }
  if (access.authSession.error) {
    return (
      <main className="entitlement-gate">
        <section className="entitlement-gate-panel" role="alert">
          <h1>Não foi possível verificar sua sessão</h1>
          <p>{access.authSession.error.message}</p>
        </section>
      </main>
    );
  }
  if (!access.authSession.data) {
    return (
      <main className="entitlement-gate">
        <section className="entitlement-gate-panel">
          <h1>Entre para continuar</h1>
          <p>Este recurso está associado à sua conta.</p>
          <Link href="/login">Entrar</Link>
        </section>
      </main>
    );
  }
  if (!access.hasAccess) {
    return (
      <main className="entitlement-gate">
        <section className="entitlement-gate-panel">
          <span className="entitlement-badge">
            {access.requiredPlan === "max" ? "Max" : "Premium"}
          </span>
          <h1>{title}</h1>
          <p>{description}</p>
          <button type="button" onClick={() => setModalOpen(true)}>
            Ver benefícios
          </button>
        </section>
        {modalOpen && (
          <UpgradeModal
            feature={feature}
            requiredPlan={access.requiredPlan}
            onClose={() => setModalOpen(false)}
          />
        )}
      </main>
    );
  }

  return children;
}

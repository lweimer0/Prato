"use client";

import type {
  EntitlementFeature,
  EntitlementPlan,
} from "@/features/entitlements/entitlements";

const featureLabels: Record<EntitlementFeature, string> = {
  "fasting-premium": "protocolos de jejum adicionais",
  "recipes-premium": "receitas adicionais",
  "recipe-planner": "planner semanal",
  education: "conteúdo educativo completo",
  workout: "acompanhamento de treino",
  "workout-personalized": "treinos personalizados",
  gamification: "gamificação",
  "tracking-micronutrients": "fibras e micronutrientes",
  "ai-coach": "AI Coach",
};

export function UpgradeModal({
  feature,
  requiredPlan,
  onClose,
}: {
  feature: EntitlementFeature;
  requiredPlan: EntitlementPlan;
  onClose: () => void;
}) {
  const planName = requiredPlan === "max" ? "Max" : "Premium";
  const benefits =
    requiredPlan === "max"
      ? [
          "Acesso ao AI Coach e treinos personalizados",
          "Recursos incluídos nos planos Free e Premium",
        ]
      : [
          "Acesso a recursos adicionais de acompanhamento",
          "Planner semanal e conteúdo educativo completo",
        ];

  return (
    <div className="entitlement-modal-backdrop">
      <section
        className="entitlement-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="entitlement-modal-title"
      >
        <button
          className="entitlement-modal-close"
          type="button"
          aria-label="Fechar"
          onClick={onClose}
        >
          ×
        </button>
        <p className="entitlement-eyebrow">PLANO {planName.toUpperCase()}</p>
        <h2 id="entitlement-modal-title">Desbloqueie {featureLabels[feature]}</h2>
        <p>
          Este recurso exige o plano {planName}. A demonstração não realiza
          cobranças nem altera o acesso da sua conta.
        </p>
        <ul>
          {benefits.map((benefit) => (
            <li key={benefit}>{benefit}</li>
          ))}
        </ul>
        <p className="entitlement-modal-note">
          O acesso é concedido somente por uma autorização confiável
          administrada pelo serviço; não é possível ativá-lo nesta tela.
        </p>
        <button
          className="entitlement-modal-action"
          type="button"
          onClick={onClose}
        >
          Entendi
        </button>
      </section>
    </div>
  );
}

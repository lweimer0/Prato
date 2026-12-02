"use client";

import { useState } from "react";
import Link from "next/link";
import { EducationNavigation } from "@/components/education/education-navigation";
import { educationTopicLabels } from "@/features/education/education-topics";
import { useEducationCatalog } from "@/features/education/hooks/use-education";
import type {
  EducationCatalogResult,
  EducationTopicFilter,
} from "@/types/education";
import { useEntitlement } from "@/features/entitlements/hooks/use-entitlement";
import { UpgradeModal } from "@/components/entitlements/upgrade-modal";

const topicFilters: Array<{
  value: EducationTopicFilter;
  label: string;
}> = [
  { value: "all", label: "Todos os temas" },
  { value: "food-labels", label: educationTopicLabels["food-labels"] },
  {
    value: "nutrition-basics",
    label: educationTopicLabels["nutrition-basics"],
  },
  { value: "food-journal", label: educationTopicLabels["food-journal"] },
  { value: "meal-planning", label: educationTopicLabels["meal-planning"] },
];

function isEducationTopicFilter(value: string): value is EducationTopicFilter {
  return topicFilters.some((filter) => filter.value === value);
}

export function EducationLibrary({
  catalog,
}: {
  catalog: EducationCatalogResult;
}) {
  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState<EducationTopicFilter>("all");
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const educationAccess = useEntitlement("education");
  const filteredCatalog = useEducationCatalog(catalog, search, topic);

  return (
    <div className="education-shell">
      <EducationNavigation current="library" />
      <main className="education-main">
        <p className="education-eyebrow">APRENDER COM INFORMAÇÃO</p>
        <h1>Educação alimentar</h1>
        <p className="education-intro">
          Artigos informativos sobre rótulos, registros e organização das
          refeições. O conteúdo não oferece recomendações personalizadas.
        </p>

        <section
          className="education-access-notice"
          aria-label="Acesso Premium"
          role="status"
        >
          <strong>Conteúdo Premium</strong>
          <p>
            Os artigos completos são liberados apenas quando o serviço confirma
            acesso Premium. A lista mostra títulos e resumos.
          </p>
          {educationAccess.isLoading && (
            <p role="status">Verificando seu acesso...</p>
          )}
          {educationAccess.error && (
            <p role="alert">
              {educationAccess.error.message} O conteúdo completo permanece
              bloqueado.
            </p>
          )}
          {!educationAccess.hasAccess && (
            <button type="button" onClick={() => setUpgradeModalOpen(true)}>
              Ver benefícios Premium
            </button>
          )}
        </section>

        <section
          className="education-filter-panel"
          aria-label="Buscar artigos educativos"
        >
          <label>
            Buscar por título, tema ou palavra-chave
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Ex.: rótulo, porção, diário..."
            />
          </label>
          <label>
            Tema
            <select
              value={topic}
              onChange={(event) => {
                if (isEducationTopicFilter(event.target.value)) {
                  setTopic(event.target.value);
                }
              }}
            >
              {topicFilters.map((filter) => (
                <option key={filter.value} value={filter.value}>
                  {filter.label}
                </option>
              ))}
            </select>
          </label>
        </section>

        {filteredCatalog && (
          <>
            <p className="education-catalog-count">
              {filteredCatalog.items.length} de {filteredCatalog.totalArticles}{" "}
              artigos
            </p>
            {filteredCatalog.items.length === 0 ? (
              <section className="education-empty">
                <h2>Nenhum artigo encontrado</h2>
                <p>Experimente outro termo ou selecione um tema diferente.</p>
              </section>
            ) : (
              <div className="education-grid">
                {filteredCatalog.items.map((article) => (
                  <article className="education-card" key={article.slug}>
                    <div className="education-card-meta">
                      <span>{educationTopicLabels[article.topic]}</span>
                      <span>{article.readingMinutes} min de leitura</span>
                    </div>
                    <div className="education-card-heading">
                      <h2>{article.title}</h2>
                      <span className="education-premium-badge">Premium</span>
                    </div>
                    <p>{article.summary}</p>
                    <div className="education-tags">
                      {article.tags.map((tag) => (
                        <span key={tag}>{tag}</span>
                      ))}
                    </div>
                    {educationAccess.hasAccess ? (
                      <Link
                        className="education-card-link"
                        href={`/education/${article.slug}`}
                      >
                        Ler artigo
                      </Link>
                    ) : (
                      <button
                        className="education-card-link"
                        type="button"
                        onClick={() => setUpgradeModalOpen(true)}
                      >
                        Ver benefícios Premium
                      </button>
                    )}
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        <p className="education-disclaimer">
          Material educativo e geral. Não é diagnóstico, prescrição ou
          aconselhamento individual; procure um profissional qualificado para
          orientações sobre sua situação.
        </p>
      </main>
      {upgradeModalOpen && (
        <UpgradeModal
          feature="education"
          requiredPlan="premium"
          onClose={() => setUpgradeModalOpen(false)}
        />
      )}
    </div>
  );
}

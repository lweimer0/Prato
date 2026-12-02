import Link from "next/link";
import { EducationNavigation } from "@/components/education/education-navigation";
import { educationTopicLabels } from "@/features/education/education-topics";
import {
  getEducationAccessMessage,
  getEducationArticle,
  getEducationCatalog,
} from "@/features/education/education.service";

type Props = {
  slug: string;
  hasPremiumAccess: boolean;
  accessError?: string;
};

export function EducationArticlePage({
  slug,
  hasPremiumAccess,
  accessError,
}: Props) {
  const preview = getEducationCatalog().items.find(
    (item) => item.slug === slug,
  );

  if (!preview) {
    return (
      <div className="education-shell">
        <EducationNavigation current="article" />
        <main className="education-main">
          <section className="education-error" role="alert">
            <p>Este artigo não foi encontrado.</p>
            <Link href="/education">Voltar aos artigos</Link>
          </section>
        </main>
      </div>
    );
  }

  if (accessError) {
    return (
      <div className="education-shell">
        <EducationNavigation current="article" />
        <main className="education-main">
          <section className="education-error" role="alert">
            <p>{accessError}</p>
            <Link href="/education">Voltar à biblioteca</Link>
          </section>
        </main>
      </div>
    );
  }

  if (!hasPremiumAccess) {
    return (
      <div className="education-shell">
        <EducationNavigation current="article" />
        <main className="education-main">
          <section className="education-access-notice">
            <span className="education-premium-badge">Premium</span>
            <h1>{preview.title}</h1>
            <p>{preview.summary}</p>
            <p>Este artigo completo é um recurso Premium.</p>
            <p>{getEducationAccessMessage()}</p>
            <p>
              A rota verifica o acesso no servidor antes de enviar o texto
              integral. A biblioteca mostra apenas títulos e resumos locais.
            </p>
            <Link className="education-primary-link" href="/education">
              Voltar à biblioteca
            </Link>
          </section>
        </main>
      </div>
    );
  }

  const article = getEducationArticle(slug, hasPremiumAccess);

  if (!article) {
    return (
      <div className="education-shell">
        <EducationNavigation current="article" />
        <main className="education-main">
          <section className="education-error" role="alert">
            <p>Este artigo não foi encontrado.</p>
            <Link href="/education">Voltar aos artigos</Link>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="education-shell">
      <EducationNavigation current="article" />
      <main className="education-main">
        <article className="education-article">
          <p className="education-eyebrow">
            {educationTopicLabels[article.topic]} · {article.readingMinutes} min
            de leitura
          </p>
          <h1>{article.title}</h1>
          <p className="education-article-summary">{article.summary}</p>
          {article.sections.map((section) => (
            <section key={section.heading}>
              <h2>{section.heading}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              {section.bullets && (
                <ul>
                  {section.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
          <p className="education-disclaimer">
            Conteúdo informativo geral. Não substitui orientação profissional
            individual.
          </p>
          <Link className="education-primary-link" href="/education">
            Voltar à biblioteca
          </Link>
        </article>
      </main>
    </div>
  );
}

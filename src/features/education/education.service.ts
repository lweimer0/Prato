import { educationArticles } from "@/features/education/education-content";
import type {
  EducationArticle,
  EducationArticlePreview,
  EducationCatalogResult,
} from "@/types/education";

const premiumAccessMessage =
  "Este conteúdo exige acesso Premium confirmado pelo serviço.";

export function getEducationCatalog(): EducationCatalogResult {
  const items = educationArticles.map(
    (article): EducationArticlePreview => ({
      slug: article.slug,
      title: article.title,
      summary: article.summary,
      topic: article.topic,
      readingMinutes: article.readingMinutes,
      access: article.access,
      tags: article.tags,
    }),
  );
  return { items, totalArticles: educationArticles.length };
}

export function getEducationArticle(
  slug: string,
  hasPremiumAccess: boolean,
): EducationArticle | null {
  if (!hasPremiumAccess) return null;
  return educationArticles.find((article) => article.slug === slug) ?? null;
}

export function getEducationAccessMessage(): string {
  return premiumAccessMessage;
}

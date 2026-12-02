import { educationTopicLabels } from "@/features/education/education-topics";
import type {
  EducationCatalogResult,
  EducationTopicFilter,
} from "@/types/education";

function normalizeSearch(value: string): string {
  return value
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

export function filterEducationCatalog(
  catalog: EducationCatalogResult,
  search: string,
  topic: EducationTopicFilter,
): EducationCatalogResult {
  const normalizedSearch = normalizeSearch(search);
  const items = catalog.items
    .filter((article) => topic === "all" || article.topic === topic)
    .filter((article) => {
      if (!normalizedSearch) return true;
      const searchableText = normalizeSearch(
        [
          article.title,
          article.summary,
          educationTopicLabels[article.topic],
          ...article.tags,
        ].join(" "),
      );
      return searchableText.includes(normalizedSearch);
    });

  return { items, totalArticles: catalog.totalArticles };
}

export type EducationTopic =
  | "food-labels"
  | "nutrition-basics"
  | "food-journal"
  | "meal-planning";

export type EducationTopicFilter = EducationTopic | "all";

export type EducationSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
};

export type EducationArticle = {
  slug: string;
  title: string;
  summary: string;
  topic: EducationTopic;
  readingMinutes: number;
  access: "premium";
  tags: string[];
  sections: EducationSection[];
};

export type EducationArticlePreview = Omit<EducationArticle, "sections">;

export type EducationCatalogResult = {
  items: EducationArticlePreview[];
  totalArticles: number;
};

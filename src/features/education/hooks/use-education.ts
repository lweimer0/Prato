"use client";

import { useMemo } from "react";
import { filterEducationCatalog } from "@/features/education/education-catalog";
import type {
  EducationCatalogResult,
  EducationTopicFilter,
} from "@/types/education";

export function useEducationCatalog(
  catalog: EducationCatalogResult,
  search: string,
  topic: EducationTopicFilter,
) {
  return useMemo(
    () => filterEducationCatalog(catalog, search, topic),
    [catalog, search, topic],
  );
}

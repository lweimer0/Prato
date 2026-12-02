import { EducationLibrary } from "@/components/education/education-library";
import { getEducationCatalog } from "@/features/education/education.service";

export default function EducationRoute() {
  return <EducationLibrary catalog={getEducationCatalog()} />;
}

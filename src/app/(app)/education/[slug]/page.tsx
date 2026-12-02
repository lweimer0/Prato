import { EducationArticlePage } from "@/components/education/education-article";
import { getSessionEntitlement } from "@/features/entitlements/entitlements.server";

export default async function EducationArticleRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  try {
    const access = await getSessionEntitlement("education");
    return (
      <EducationArticlePage
        slug={slug}
        hasPremiumAccess={access.hasAccess}
      />
    );
  } catch {
    return (
      <EducationArticlePage
        slug={slug}
        hasPremiumAccess={false}
        accessError="Não foi possível confirmar seu acesso. Tente novamente."
      />
    );
  }
}

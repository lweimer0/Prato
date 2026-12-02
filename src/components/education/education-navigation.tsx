"use client";

import Link from "next/link";

type Props = {
  current: "library" | "article";
};

export function EducationNavigation({ current }: Props) {
  return (
    <header className="education-header">
      <Link className="education-brand" href="/education">
        prato<span>.</span>
      </Link>
      <nav aria-label="Navegação de educação">
        <Link
          aria-current={current === "library" ? "page" : undefined}
          href="/education"
        >
          Educação · Premium
        </Link>
        <Link href="/workout">Treino · Premium</Link>
        <Link href="/gamification">Gamificação · Premium</Link>
        <Link href="/ai-coach">AI Coach · Max</Link>
        <Link href="/recipes">Receitas</Link>
        <Link href="/diary">Diário</Link>
        <Link href="/settings">Configurações</Link>
      </nav>
    </header>
  );
}

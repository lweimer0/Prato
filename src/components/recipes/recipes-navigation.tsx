"use client";

import Link from "next/link";

type Props = {
  current: "library" | "planner";
};

export function RecipesNavigation({ current }: Props) {
  return (
    <header className="recipes-header">
      <Link className="recipes-brand" href="/recipes">
        prato<span>.</span>
      </Link>
      <nav aria-label="Navegação de receitas">
        <Link
          aria-current={current === "library" ? "page" : undefined}
          href="/recipes"
        >
          Receitas
        </Link>
        <Link
          aria-current={current === "planner" ? "page" : undefined}
          href="/recipes/planner"
        >
          Planner semanal · Premium
        </Link>
        <Link href="/education">Educação · Premium</Link>
        <Link href="/workout">Treino · Premium</Link>
        <Link href="/gamification">Gamificação · Premium</Link>
        <Link href="/ai-coach">AI Coach · Max</Link>
        <Link href="/tracking">Acompanhamento</Link>
        <Link href="/diary">Diário</Link>
        <Link href="/settings">Configurações</Link>
      </nav>
    </header>
  );
}

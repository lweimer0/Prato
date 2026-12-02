"use client";

import Link from "next/link";

export function GamificationNavigation() {
  return (
    <header className="gamification-header">
      <Link className="gamification-brand" href="/gamification">
        prato<span>.</span>
      </Link>
      <nav aria-label="Navegação da gamificação">
        <Link aria-current="page" href="/gamification">
          Gamificação · Premium
        </Link>
        <Link href="/diary">Diário</Link>
        <Link href="/tracking">Acompanhamento</Link>
        <Link href="/goals">Metas</Link>
        <Link href="/settings">Configurações</Link>
        <Link href="/recipes">Receitas</Link>
      </nav>
    </header>
  );
}

"use client";

import Link from "next/link";

export function DiaryNavigation() {
  return (
    <header className="diary-header">
      <Link className="diary-brand" href="/diary">prato<span>.</span></Link>
      <nav aria-label="Navegação do diário">
        <Link aria-current="page" href="/diary">Diário</Link>
        <Link href="/tracking">Acompanhamento</Link>
        <Link href="/fasting">Jejum</Link>
        <Link href="/recipes">Receitas</Link>
        <Link href="/education">Educação · Premium</Link>
        <Link href="/workout">Treino · Premium</Link>
        <Link href="/gamification">Gamificação · Premium</Link>
        <Link href="/ai-coach">AI Coach · Max</Link>
        <Link href="/goals">Metas</Link>
        <Link href="/settings">Configurações</Link>
        <Link href="/food-log/add">Adicionar alimento</Link>
      </nav>
    </header>
  );
}

"use client";

import Link from "next/link";

export function TrackingNavigation() {
  return (
    <header className="tracking-header">
      <Link className="tracking-brand" href="/tracking">prato<span>.</span></Link>
      <nav aria-label="Navegação do acompanhamento">
        <Link href="/tracking">Nutrição</Link>
        <Link href="/tracking/weight">Peso</Link>
        <Link href="/tracking/water">Água</Link>
        <Link href="/fasting">Jejum</Link>
        <Link href="/recipes">Receitas</Link>
        <Link href="/education">Educação · Premium</Link>
        <Link href="/workout">Treino · Premium</Link>
        <Link href="/gamification">Gamificação · Premium</Link>
        <Link href="/ai-coach">AI Coach · Max</Link>
        <Link href="/goals">Metas</Link>
        <Link href="/settings">Configurações</Link>
        <Link href="/diary">Diário</Link>
        <Link href="/food-log/add">Adicionar alimento</Link>
      </nav>
    </header>
  );
}

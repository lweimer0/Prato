"use client";

import Link from "next/link";

export function GoalsNavigation() {
  return (
    <header className="goals-header">
      <Link className="goals-brand" href="/goals">prato<span>.</span></Link>
      <nav aria-label="Navegação de metas">
        <Link href="/goals">Perfil e metas</Link>
        <Link href="/tracking">Acompanhamento</Link>
        <Link href="/fasting">Jejum</Link>
        <Link href="/recipes">Receitas</Link>
        <Link href="/education">Educação · Premium</Link>
        <Link href="/workout">Treino · Premium</Link>
        <Link href="/gamification">Gamificação · Premium</Link>
        <Link href="/ai-coach">AI Coach · Max</Link>
        <Link href="/diary">Diário</Link>
        <Link href="/settings">Configurações</Link>
        <Link href="/food-log/add">Adicionar alimento</Link>
      </nav>
    </header>
  );
}

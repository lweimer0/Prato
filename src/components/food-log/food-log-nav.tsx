"use client";

import Link from "next/link";

export function FoodLogNav() {
  return (
    <header className="food-log-header">
      <Link className="food-log-brand" href="/food-log/add">prato<span>.</span></Link>
      <nav aria-label="Navegação do Food Log" className="food-log-links">
        <Link href="/diary">Diário</Link>
        <Link href="/tracking">Acompanhamento</Link>
        <Link href="/fasting">Jejum</Link>
        <Link href="/recipes">Receitas</Link>
        <Link href="/education">Educação · Premium</Link>
        <Link href="/workout">Treino · Premium</Link>
        <Link href="/gamification">Gamificação · Premium</Link>
        <Link href="/ai-coach">AI Coach · Max</Link>
        <Link href="/goals">Metas</Link>
        <Link href="/settings">Configurações</Link>
        <Link href="/food-log/add">Adicionar</Link>
        <Link href="/food-log/photo">Foto</Link>
        <Link href="/food-log/barcode">Código de barras</Link>
        <Link href="/food-log/search">Buscar</Link>
      </nav>
    </header>
  );
}

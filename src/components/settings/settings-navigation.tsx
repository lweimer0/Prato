"use client";

import Link from "next/link";

export function SettingsNavigation() {
  return (
    <header className="settings-header">
      <Link className="settings-brand" href="/settings">
        prato<span>.</span>
      </Link>
      <nav aria-label="Navegação das configurações">
        <Link aria-current="page" href="/settings">
          Conta e privacidade
        </Link>
        <Link href="/diary">Diário</Link>
        <Link href="/tracking">Acompanhamento</Link>
        <Link href="/goals">Metas</Link>
      </nav>
    </header>
  );
}

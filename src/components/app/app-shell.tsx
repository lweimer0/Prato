"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { authSessionSyncErrorKey } from "@/features/auth/session-cookie";
import { useAuthActions, useAuthUser } from "@/features/auth/hooks/use-auth";

const navigationItems = [
  { href: "/diary", label: "Diário" },
  { href: "/food-log/add", label: "Adicionar alimento" },
  { href: "/tracking", label: "Acompanhamento", exact: true },
  { href: "/tracking/weight", label: "Peso" },
  { href: "/tracking/water", label: "Água" },
  { href: "/goals", label: "Metas" },
  { href: "/fasting", label: "Jejum" },
  { href: "/recipes", label: "Receitas", exact: true },
  { href: "/recipes/planner", label: "Planner semanal", badge: "Premium" },
  { href: "/education", label: "Educação", badge: "Premium" },
  { href: "/workout", label: "Treino", badge: "Premium" },
  { href: "/gamification", label: "Gamificação", badge: "Premium" },
  { href: "/ai-coach", label: "AI Coach", badge: "Max" },
  { href: "/settings", label: "Conta e privacidade" },
];

function isActivePath(pathname: string, href: string, exact = false) {
  return pathname === href || (!exact && pathname.startsWith(`${href}/`));
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const authSession = useAuthUser();
  const signOut = useAuthActions().signOut;
  const sessionSyncError = useQuery<string | null>({
    queryKey: authSessionSyncErrorKey,
    queryFn: async () => null,
    enabled: false,
    initialData: null,
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [serviceWorkerError, setServiceWorkerError] = useState("");
  const isAuthPage = pathname === "/login" || pathname === "/register";

  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }

    let active = true;
    void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      if (active) {
        setServiceWorkerError(
          "Não foi possível ativar o suporte offline neste navegador.",
        );
      }
    });
    return () => {
      active = false;
    };
  }, []);

  if (isAuthPage) return <>{children}</>;

  function handleSignOut() {
    signOut.mutate(undefined, {
      onSuccess: () => router.replace("/login"),
    });
  }

  return (
    <div className={`app-layout${menuOpen ? " is-menu-open" : ""}`}>
      {menuOpen && (
        <button
          className="app-mobile-scrim"
          type="button"
          aria-label="Fechar menu"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside className="app-sidebar" id="app-navigation">
        <Link
          className="app-brand"
          href="/diary"
          onClick={() => setMenuOpen(false)}
        >
          prato<span>.</span>
        </Link>
        <p className="app-sidebar-label">Seu espaço</p>
        <nav className="app-nav" aria-label="Navegação principal">
          {navigationItems.map((item) => {
            const active = isActivePath(
              pathname,
              item.href,
              item.exact,
            );
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={() => setMenuOpen(false)}
              >
                <span>{item.label}</span>
                {item.badge && (
                  <small className="app-nav-badge">{item.badge}</small>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="app-account">
          <span className="app-account-email">
            {authSession.data?.email ??
              (authSession.isLoading ? "Verificando conta..." : "Conta")}
          </span>
          {signOut.error && (
            <p className="app-shell-error" role="alert">
              {signOut.error.message}
            </p>
          )}
          {sessionSyncError.data && (
            <p className="app-shell-error" role="alert">
              {sessionSyncError.data}
            </p>
          )}
          {authSession.data && (
            <button
              className="app-signout-button"
              type="button"
              onClick={handleSignOut}
              disabled={signOut.isPending}
            >
              {signOut.isPending ? "Saindo..." : "Sair"}
            </button>
          )}
          {serviceWorkerError && (
            <p className="app-shell-error" role="status">
              {serviceWorkerError}
            </p>
          )}
        </div>
      </aside>
      <div className="app-layout-main">
        <header className="app-topbar">
          <button
            className="app-mobile-menu-button"
            type="button"
            aria-controls="app-navigation"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Fechar navegação" : "Abrir navegação"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? "×" : "☰"}
          </button>
          <span className="app-topbar-account">
            {authSession.data?.email ?? ""}
          </span>
        </header>
        <div className="app-page-content">{children}</div>
      </div>
    </div>
  );
}

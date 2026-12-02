"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAuthActions } from "@/features/auth/hooks/use-auth";
import { useAuthUser } from "@/features/auth/hooks/use-auth";
import type { AuthProvider } from "@/types/auth";
import { SocialAuthButtons } from "@/components/auth/social-auth-buttons";
import { synchronizeAuthSessionCookie } from "@/services/auth-session.service";

type AuthFormProps = { mode: "login" | "register" };

function getSafeRedirectPath(): string {
  const fallback = "/diary";
  const requestedPath = new URLSearchParams(window.location.search).get("next");
  if (!requestedPath) return fallback;

  try {
    const destination = new URL(requestedPath, window.location.origin);
    const protectedRoots = [
      "/diary",
      "/tracking",
      "/goals",
      "/fasting",
      "/food-log",
      "/recipes",
      "/education",
      "/workout",
      "/gamification",
      "/ai-coach",
      "/settings",
    ];
    const isProtectedPath = protectedRoots.some(
      (root) =>
        destination.pathname === root ||
        destination.pathname.startsWith(`${root}/`),
    );
    if (destination.origin !== window.location.origin || !isProtectedPath) {
      return fallback;
    }
    return `${destination.pathname}${destination.search}${destination.hash}`;
  } catch {
    return fallback;
  }
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const authSession = useAuthUser();
  const isRegister = mode === "register";
  const { signIn, register, signInWithProvider, sendPasswordReset } =
    useAuthActions();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const redirectingUid = useRef<string | null>(null);
  const pending =
    signIn.isPending || register.isPending || signInWithProvider.isPending;

  useEffect(() => {
    const user = authSession.data;
    if (!user || redirectingUid.current === user.uid) return;

    redirectingUid.current = user.uid;
    let active = true;
    void synchronizeAuthSessionCookie(user)
      .then(() => {
        if (active) router.replace(getSafeRedirectPath());
      })
      .catch((error: unknown) => {
        if (!active) return;
        redirectingUid.current = null;
        setFormError(
          error instanceof Error
            ? error.message
            : "Não foi possível iniciar uma sessão protegida.",
        );
      });

    return () => {
      active = false;
    };
  }, [authSession.data, router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setSuccessMessage("");

    if (isRegister && password !== confirmPassword) {
      setFormError("As senhas não conferem.");
      return;
    }

    try {
      if (isRegister) {
        await register.mutateAsync({ email, password });
      } else {
        await signIn.mutateAsync({ email, password });
      }
      setSuccessMessage(
        isRegister
          ? "Sua conta foi criada com sucesso."
          : "Login realizado com sucesso.",
      );
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Não foi possível concluir a autenticação. Tente novamente.",
      );
    }
  }

  async function signInSocial(provider: AuthProvider) {
    setFormError("");
    setSuccessMessage("");
    try {
      await signInWithProvider.mutateAsync(provider);
      setSuccessMessage("Login realizado com sucesso.");
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Não foi possível concluir a autenticação. Tente novamente.",
      );
    }
  }

  async function resetPassword() {
    setFormError("");
    setSuccessMessage("");
    if (!email.trim()) {
      setFormError("Informe seu e-mail para receber o link de redefinição.");
      return;
    }

    try {
      await sendPasswordReset.mutateAsync(email);
      setSuccessMessage("Enviamos um link de redefinição para seu e-mail.");
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Não foi possível enviar o link. Tente novamente.",
      );
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <Link className="brand" href="/login" aria-label="Prato, início do login">
          prato<span>.</span>
        </Link>
        <p className="eyebrow">COMIDA BOA, ROTINA LEVE</p>
        <h1 id="auth-title">
          {isRegister ? "Crie sua conta" : "Boas-vindas de volta"}
        </h1>
        <p className="auth-description">
          {isRegister
            ? "Entre para começar a organizar sua alimentação."
            : "Entre na sua conta para continuar."}
        </p>

        <SocialAuthButtons isPending={pending} onSignIn={signInSocial} />

        <div className="auth-divider"><span>ou use seu e-mail</span></div>

        <form className="auth-form" onSubmit={submit}>
          <label htmlFor="email">E-mail</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="voce@exemplo.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            disabled={pending}
          />

          <label htmlFor="password">Senha</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete={isRegister ? "new-password" : "current-password"}
            placeholder="Pelo menos 6 caracteres"
            minLength={6}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            disabled={pending}
          />

          {isRegister && (
            <>
              <label htmlFor="confirm-password">Confirme sua senha</label>
              <input
                id="confirm-password"
                name="confirm-password"
                type="password"
                autoComplete="new-password"
                placeholder="Digite sua senha novamente"
                minLength={6}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
                disabled={pending}
              />
            </>
          )}

          {!isRegister && (
            <button
              className="text-button forgot-password"
              type="button"
              onClick={resetPassword}
              disabled={pending || sendPasswordReset.isPending}
            >
              {sendPasswordReset.isPending
                ? "Enviando link..."
                : "Esqueceu sua senha?"}
            </button>
          )}

          {formError && (
            <p className="form-message error" role="alert">{formError}</p>
          )}
          {successMessage && (
            <p className="form-message success" role="status">{successMessage}</p>
          )}

          <button className="primary-button" type="submit" disabled={pending}>
            {pending
              ? "Aguarde..."
              : isRegister
                ? "Criar conta"
                : "Entrar"}
          </button>
        </form>

        <p className="auth-switch">
          {isRegister ? "Já tem uma conta?" : "Ainda não tem uma conta?"}{" "}
          <Link href={isRegister ? "/login" : "/register"}>
            {isRegister ? "Entrar" : "Criar conta"}
          </Link>
        </p>
      </section>
      <aside className="auth-aside" aria-hidden="true">
        <div className="aside-orb orb-one" />
        <div className="aside-orb orb-two" />
        <div className="aside-copy">
          <span className="aside-kicker">SEU PRÓXIMO PASSO</span>
          <p>Mais equilíbrio, <em>um prato de cada vez.</em></p>
        </div>
        <span className="aside-caption">Feito para a sua vida real.</span>
      </aside>
    </main>
  );
}

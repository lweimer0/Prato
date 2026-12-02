"use client";

import type { AuthProvider } from "@/types/auth";

type Props = {
  isPending: boolean;
  onSignIn: (provider: AuthProvider) => void;
};

export function SocialAuthButtons({ isPending, onSignIn }: Props) {
  return (
    <div className="social-auth">
      <button
        className="social-button"
        type="button"
        disabled={isPending}
        onClick={() => onSignIn("google")}
      >
        <span aria-hidden="true" className="google-mark">G</span>
        Continuar com Google
      </button>
      <button
        className="social-button"
        type="button"
        disabled={isPending}
        onClick={() => onSignIn("apple")}
      >
        <span aria-hidden="true" className="apple-mark">●</span>
        Continuar com Apple
      </button>
    </div>
  );
}

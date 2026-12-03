import {
  GoogleAuthProvider,
  EmailAuthProvider,
  OAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { auth } from "@/services/firebase";
import type {
  AccountReauthentication,
  AuthCredentials,
  AuthProvider,
} from "@/types/auth";

export function getCurrentUser(): Promise<User | null> {
  return new Promise((resolve, reject) => {
    let unsubscribe = () => {};
    unsubscribe = onAuthStateChanged(
      auth,
      (user) => {
        unsubscribe();
        resolve(user);
      },
      (error) => {
        unsubscribe();
        reject(new Error(getAuthErrorMessage(error)));
      },
    );
  });
}

function getAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";

  const messages: Record<string, string> = {
    "auth/invalid-api-key":
      "A configuração do Firebase está inválida. Revise as variáveis de ambiente.",
    "auth/unauthorized-domain":
      "Este domínio não está autorizado no Firebase Authentication.",
    "auth/invalid-email": "Informe um e-mail válido.",
    "auth/missing-password": "Informe sua senha.",
    "auth/weak-password": "A senha deve ter pelo menos 6 caracteres.",
    "auth/email-already-in-use": "Este e-mail já está cadastrado.",
    "auth/user-not-found": "Não encontramos uma conta com este e-mail.",
    "auth/wrong-password": "E-mail ou senha incorretos.",
    "auth/invalid-credential": "E-mail ou senha incorretos.",
    "auth/user-disabled": "Esta conta foi desativada.",
    "auth/account-exists-with-different-credential":
      "Este e-mail já está associado a outra forma de login.",
    "auth/popup-closed-by-user": "A janela de login foi fechada antes da conclusão.",
    "auth/cancelled-popup-request": "Já existe uma solicitação de login em andamento.",
    "auth/popup-blocked": "Permita pop-ups no navegador para entrar com este provedor.",
    "auth/network-request-failed":
      "Não foi possível conectar. Verifique sua internet e tente novamente.",
    "auth/too-many-requests":
      "Muitas tentativas. Aguarde um momento e tente novamente.",
    "auth/requires-recent-login":
      "Sua sessão precisa ser revalidada para concluir esta ação.",
    "auth/user-mismatch":
      "A credencial informada não corresponde à conta atual.",
    "auth/user-token-expired":
      "Sua sessão expirou. Entre novamente e tente outra vez.",
    "auth/operation-not-allowed":
      "Este método de login ainda não está habilitado no Firebase.",
  };

  return (
    messages[code] ??
    "Não foi possível concluir a autenticação. Tente novamente."
  );
}

async function withAuthError<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    throw new Error(getAuthErrorMessage(error));
  }
}

export const authService = {
  register({ email, password }: AuthCredentials) {
    return withAuthError(() =>
      createUserWithEmailAndPassword(auth, email.trim(), password),
    );
  },

  signIn({ email, password }: AuthCredentials) {
    return withAuthError(() =>
      signInWithEmailAndPassword(auth, email.trim(), password),
    );
  },

  signInWithProvider(provider: AuthProvider) {
    const authProvider =
      provider === "google"
        ? new GoogleAuthProvider()
        : new OAuthProvider("apple.com");

    if (provider === "apple") {
      authProvider.addScope("email");
      authProvider.addScope("name");
    }

    return withAuthError(() => signInWithPopup(auth, authProvider));
  },

  reauthenticateAccount(
    user: User,
    input: AccountReauthentication,
  ) {
    if (input.provider === "password") {
      const email = user.email;
      if (!email) {
        return Promise.reject(
          new Error("Esta conta não possui um e-mail para reautenticação."),
        );
      }
      return withAuthError(() =>
        reauthenticateWithCredential(
          user,
          EmailAuthProvider.credential(email, input.password),
        ),
      );
    }

    const authProvider =
      input.provider === "google"
        ? new GoogleAuthProvider()
        : new OAuthProvider("apple.com");
    if (input.provider === "apple") {
      authProvider.addScope("email");
      authProvider.addScope("name");
    }
    return withAuthError(() =>
      reauthenticateWithPopup(user, authProvider),
    );
  },

  deleteAccount(user: User) {
    return withAuthError(() => deleteUser(user));
  },

  sendPasswordReset(email: string) {
    return withAuthError(() => sendPasswordResetEmail(auth, email.trim()));
  },

  signOut() {
    return withAuthError(() => signOut(auth));
  },
};

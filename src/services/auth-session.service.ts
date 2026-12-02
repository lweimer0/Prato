import type { User } from "firebase/auth";

let pendingSync: Promise<void> = Promise.resolve();

async function updateSessionCookie(user: User | null): Promise<void> {
  let response: Response;
  if (!user) {
    response = await fetch("/api/auth/session", {
      method: "DELETE",
      cache: "no-store",
    });
  } else {
    const idToken = await user.getIdToken();
    response = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
      cache: "no-store",
    });
  }

  if (!response.ok) {
    throw new Error(
      response.status === 503
        ? "O serviço de autenticação está indisponível. Tente novamente."
        : "Não foi possível iniciar uma sessão protegida. Tente novamente.",
    );
  }
}

export function synchronizeAuthSessionCookie(
  user: User | null,
): Promise<void> {
  pendingSync = pendingSync.catch(() => undefined).then(() =>
    updateSessionCookie(user),
  );
  return pendingSync;
}

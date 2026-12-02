"use client";

import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { onIdTokenChanged } from "firebase/auth";
import { useAuthUser } from "@/features/auth/hooks/use-auth";
import { auth } from "@/services/firebase";
import { synchronizeAuthSessionCookie } from "@/services/auth-session.service";
import { authSessionSyncErrorKey } from "@/features/auth/session-cookie";

export function AuthQueryProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1, refetchOnWindowFocus: false },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AuthSessionSync />
      {children}
    </QueryClientProvider>
  );
}

function AuthSessionSync() {
  useAuthUser();
  const queryClient = useQueryClient();

  useEffect(
    () =>
      onIdTokenChanged(auth, (user) => {
        void synchronizeAuthSessionCookie(user)
          .then(() =>
            queryClient.setQueryData(authSessionSyncErrorKey, null),
          )
          .catch((error: unknown) =>
            queryClient.setQueryData(
              authSessionSyncErrorKey,
              error instanceof Error
                ? error.message
                : "Não foi possível iniciar uma sessão protegida.",
            ),
          );
      }),
    [queryClient],
  );

  return null;
}

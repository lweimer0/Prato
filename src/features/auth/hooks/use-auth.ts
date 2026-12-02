"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/services/firebase";
import { synchronizeAuthSessionCookie } from "@/services/auth-session.service";
import { authService, getCurrentUser } from "@/services/auth.service";
import type { AuthCredentials, AuthProvider } from "@/types/auth";

export const authUserQueryKey = ["auth", "user"] as const;

export function useAuthUser() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: authUserQueryKey,
    queryFn: getCurrentUser,
    staleTime: Infinity,
  });

  useEffect(
    () =>
      onAuthStateChanged(auth, (user) => {
        queryClient.setQueryData(authUserQueryKey, user);
      }),
    [queryClient],
  );

  return query;
}

export function useAuthActions() {
  const queryClient = useQueryClient();
  const updateUser = (user: Awaited<ReturnType<typeof getCurrentUser>>) => {
    queryClient.setQueryData(authUserQueryKey, user);
  };

  const signIn = useMutation({
    mutationFn: async (credentials: AuthCredentials) => {
      const { user } = await authService.signIn(credentials);
      await synchronizeAuthSessionCookie(user);
      return user;
    },
    onSuccess: updateUser,
  });

  const register = useMutation({
    mutationFn: async (credentials: AuthCredentials) => {
      const { user } = await authService.register(credentials);
      await synchronizeAuthSessionCookie(user);
      return user;
    },
    onSuccess: updateUser,
  });

  const signInWithProvider = useMutation({
    mutationFn: async (provider: AuthProvider) => {
      const { user } = await authService.signInWithProvider(provider);
      await synchronizeAuthSessionCookie(user);
      return user;
    },
    onSuccess: updateUser,
  });

  const sendPasswordReset = useMutation({
    mutationFn: authService.sendPasswordReset,
  });

  const signOut = useMutation({
    mutationFn: async () => {
      await synchronizeAuthSessionCookie(null);
      await authService.signOut();
    },
    onSuccess: () => updateUser(null),
  });

  return { signIn, register, signInWithProvider, sendPasswordReset, signOut };
}

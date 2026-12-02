"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuthUser } from "@/features/auth/hooks/use-auth";
import {
  deleteUserAccount,
  exportUserData,
} from "@/services/settings.service";

export function useSettings() {
  const authSession = useAuthUser();
  const queryClient = useQueryClient();
  const uid = authSession.data?.uid;

  const exportMutation = useMutation({
    mutationFn: () => {
      if (!uid) {
        throw new Error("Entre na sua conta para exportar seus dados.");
      }
      return exportUserData(uid);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => {
      if (!uid) {
        throw new Error("Entre na sua conta para excluir seus dados.");
      }
      return deleteUserAccount(uid);
    },
    onSuccess: () => queryClient.clear(),
  });

  return { authSession, exportMutation, deleteMutation };
}

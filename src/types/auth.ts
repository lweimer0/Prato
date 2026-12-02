import type { User } from "firebase/auth";

export type AuthUser = User;

export type AuthCredentials = {
  email: string;
  password: string;
};

export type AuthFormValues = AuthCredentials & {
  confirmPassword?: string;
};

export type AuthProvider = "google" | "apple";

export type AccountReauthentication =
  | { provider: "password"; password: string }
  | { provider: "google" | "apple" };

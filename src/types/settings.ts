import type { AccountReauthentication } from "@/types/auth";

export type SettingsReauthentication = AccountReauthentication;

export type ExportedFirestoreDocument = {
  id: string;
  data: Record<string, unknown>;
};

export type ExportedCollection = {
  complete: boolean;
  documents: ExportedFirestoreDocument[];
};

export type UserDataExport = {
  format: "prato-user-data-export";
  schemaVersion: 1;
  exportedAt: string;
  complete: boolean;
  account: {
    uid: string;
    email: string | null;
    emailVerified: boolean;
    displayName: string | null;
    phoneNumber: string | null;
    photoURL: string | null;
    providers: string[];
    createdAt: string | null;
    lastSignInAt: string | null;
  };
  firestore: {
    rootDocument: ExportedFirestoreDocument | null;
    collections: Record<string, ExportedCollection>;
  };
  excluded: {
    fields: string[];
    sources: string[];
  };
  errors: Array<{
    path: string;
    message: string;
  }>;
};

export type AccountDeletionPhase =
  | "reauthentication"
  | "integration"
  | "firestore"
  | "authentication";

export type AccountDeletionResult = {
  deletedFirestoreDocuments: number;
};

import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  writeBatch,
  type QuerySnapshot,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { authService, getCurrentUser } from "@/services/auth.service";
import { auth, db } from "@/services/firebase";
import type {
  AccountDeletionPhase,
  AccountDeletionResult,
  ExportedCollection,
  ExportedFirestoreDocument,
  UserDataExport,
} from "@/types/settings";

export const USER_DATA_COLLECTIONS = [
  "foodLog",
  "weightLog",
  "waterLog",
  "fasting",
  "fastingLog",
  "goals",
  "mealPlanner",
  "workoutLog",
  "gamificationDays",
] as const;

const exportPageSize = 200;
const deleteBatchSize = 400;
const sensitiveFieldName =
  /token|secret|password|credential|api[_-]?key|authorization|cookie|private[_-]?key/i;

type ExportError = UserDataExport["errors"][number];

export class SettingsDeletionError extends Error {
  constructor(
    readonly phase: AccountDeletionPhase,
    readonly deletedFirestoreDocuments: number,
    message: string,
    readonly failedPaths: string[] = [],
  ) {
    super(message);
    this.name = "SettingsDeletionError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function requireCurrentUser(expectedUid: string): Promise<User> {
  let user = auth.currentUser;
  if (!user) {
    try {
      user = await getCurrentUser();
    } catch {
      throw new Error("Não foi possível validar sua sessão. Entre novamente.");
    }
  }
  if (!user) {
    throw new Error("Entre na sua conta para acessar as configurações.");
  }
  if (user.uid !== expectedUid) {
    throw new Error("Sua sessão mudou. Atualize a página e tente novamente.");
  }
  return user;
}

function firestoreErrorMessage(error: unknown, action: "read" | "delete") {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";
  const messages: Record<string, string> = {
    "permission-denied": "O Firebase negou o acesso a estes dados.",
    unavailable: "O Firebase está temporariamente indisponível.",
    unauthenticated: "Sua sessão expirou. Entre novamente.",
  };
  if (messages[code]) return messages[code];
  if (error instanceof Error && !code) return error.message;
  return action === "read"
    ? "Não foi possível ler este caminho do Firestore."
    : "Não foi possível remover este caminho do Firestore.";
}

function serializeExportValue(
  value: unknown,
  path: string,
  excludedFields: Set<string>,
): unknown {
  if (value instanceof Timestamp) {
    return { type: "timestamp", iso: value.toDate().toISOString() };
  }
  if (value instanceof Date) return value.toISOString();
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error(`O campo "${path}" contém um número não exportável.`);
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item, index) =>
      serializeExportValue(item, `${path}[${index}]`, excludedFields),
    );
  }
  if (isRecord(value)) {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new Error(`O campo "${path}" tem um tipo não exportável.`);
    }
    const serialized: Record<string, unknown> = {};
    for (const [key, nestedValue] of Object.entries(value)) {
      const nestedPath = `${path}.${key}`;
      if (sensitiveFieldName.test(key)) {
        excludedFields.add(nestedPath);
        continue;
      }
      serialized[key] = serializeExportValue(
        nestedValue,
        nestedPath,
        excludedFields,
      );
    }
    return serialized;
  }
  throw new Error(`O campo "${path}" tem um tipo não exportável.`);
}

function serializeDocumentData(
  value: unknown,
  path: string,
  excludedFields: Set<string>,
): Record<string, unknown> {
  const serialized = serializeExportValue(value, path, excludedFields);
  if (!isRecord(serialized)) {
    throw new Error(`O documento "${path}" não contém um objeto exportável.`);
  }
  return serialized;
}

function exportErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "O Firebase retornou um erro de leitura não identificado.";
}

async function exportCollection(
  uid: string,
  collectionName: (typeof USER_DATA_COLLECTIONS)[number],
  excludedFields: Set<string>,
  errors: ExportError[],
): Promise<ExportedCollection> {
  const result: ExportedCollection = { complete: true, documents: [] };
  const collectionPath = `users/${uid}/${collectionName}`;
  const reference = collection(db, "users", uid, collectionName);
  let cursor: QueryDocumentSnapshot | null = null;

  while (true) {
    let page: QuerySnapshot;
    try {
      const pageQuery = cursor
        ? query(
            reference,
            orderBy(documentId()),
            startAfter(cursor),
            limit(exportPageSize),
          )
        : query(reference, orderBy(documentId()), limit(exportPageSize));
      page = await getDocs(pageQuery);
    } catch (error) {
      result.complete = false;
      errors.push({
        path: collectionPath,
        message: firestoreErrorMessage(error, "read"),
      });
      break;
    }

    for (const snapshot of page.docs) {
      const documentPath = `${collectionPath}/${snapshot.id}`;
      try {
        result.documents.push({
          id: snapshot.id,
          data: serializeDocumentData(
            snapshot.data({ serverTimestamps: "estimate" }),
            documentPath,
            excludedFields,
          ),
        });
      } catch (error) {
        result.complete = false;
        errors.push({
          path: documentPath,
          message: exportErrorMessage(error),
        });
      }
    }

    if (page.size < exportPageSize) break;
    cursor = page.docs[page.docs.length - 1] ?? null;
  }

  return result;
}

export async function exportUserData(
  expectedUid: string,
): Promise<UserDataExport> {
  const user = await requireCurrentUser(expectedUid);
  const errors: ExportError[] = [];
  const excludedFields = new Set<string>();
  const collections: Record<string, ExportedCollection> = {};

  let rootDocument: ExportedFirestoreDocument | null = null;
  try {
    const rootSnapshot = await getDoc(doc(db, "users", user.uid));
    if (rootSnapshot.exists()) {
      rootDocument = {
        id: rootSnapshot.id,
        data: serializeDocumentData(
          rootSnapshot.data({ serverTimestamps: "estimate" }),
          `users/${user.uid}`,
          excludedFields,
        ),
      };
    }
  } catch (error) {
    errors.push({
      path: `users/${user.uid}`,
      message: firestoreErrorMessage(error, "read"),
    });
  }

  for (const collectionName of USER_DATA_COLLECTIONS) {
    collections[collectionName] = await exportCollection(
      user.uid,
      collectionName,
      excludedFields,
      errors,
    );
  }

  return {
    format: "prato-user-data-export",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    complete: errors.length === 0,
    account: {
      uid: user.uid,
      email: user.email,
      emailVerified: user.emailVerified,
      displayName: user.displayName,
      phoneNumber: user.phoneNumber,
      photoURL: user.photoURL,
      providers: user.providerData.map((provider) => provider.providerId),
      createdAt: user.metadata.creationTime ?? null,
      lastSignInAt: user.metadata.lastSignInTime ?? null,
    },
    firestore: { rootDocument, collections },
    excluded: {
      fields: [...excludedFields].sort(),
      sources: [
        "Credenciais, tokens, cookies e segredos foram omitidos.",
        "Tokens Fitbit ficam em cookie HttpOnly criptografado e não são lidos nem incluídos.",
        "Chaves e segredos do servidor não fazem parte dos dados da conta.",
      ],
    },
    errors,
  };
}

async function clearFitbitCookies(user: User): Promise<void> {
  let token: string;
  try {
    token = await user.getIdToken(true);
  } catch {
    throw new SettingsDeletionError(
      "integration",
      0,
      "Não foi possível atualizar a sessão; nenhum dado foi apagado.",
    );
  }

  let response: Response;
  try {
    response = await fetch("/api/workout/fitbit/disconnect", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    throw new SettingsDeletionError(
      "integration",
      0,
      "Não foi possível limpar os cookies Fitbit deste navegador; nenhum dado foi apagado.",
    );
  }

  const body: unknown = await response.json().catch(() => null);
  if (
    !response.ok ||
    !isRecord(body) ||
    body.disconnected !== true
  ) {
    throw new SettingsDeletionError(
      "integration",
      0,
      isRecord(body) && typeof body.message === "string"
        ? `Não foi possível limpar os cookies Fitbit deste navegador; nenhum dado foi apagado. ${body.message}`
        : "Não foi possível confirmar a limpeza dos cookies Fitbit; nenhum dado foi apagado.",
    );
  }
}

async function deleteCollectionDocuments(
  uid: string,
  collectionName: (typeof USER_DATA_COLLECTIONS)[number],
): Promise<number> {
  const reference = collection(db, "users", uid, collectionName);
  let deletedDocuments = 0;

  while (true) {
    const page = await getDocs(
      query(
        reference,
        orderBy(documentId()),
        limit(deleteBatchSize),
      ),
    );
    if (page.empty) return deletedDocuments;

    const batch = writeBatch(db);
    for (const snapshot of page.docs) batch.delete(snapshot.ref);
    await batch.commit();
    deletedDocuments += page.size;
  }
}

export async function deleteUserAccount(
  expectedUid: string,
): Promise<AccountDeletionResult> {
  const user = await requireCurrentUser(expectedUid);
  let authTime: number;
  try {
    const tokenResult = await user.getIdTokenResult(true);
    authTime = Date.parse(tokenResult.authTime);
  } catch (error) {
    throw new SettingsDeletionError(
      "reauthentication",
      0,
      error instanceof Error
        ? error.message
        : "Não foi possível verificar a autenticação recente. Nenhum dado foi apagado.",
    );
  }
  if (!Number.isFinite(authTime) || Date.now() - authTime > 5 * 60_000) {
    throw new SettingsDeletionError(
      "reauthentication",
      0,
      "A autenticação precisa ser recente. Revalide sua identidade; nenhum dado foi apagado.",
    );
  }

  await clearFitbitCookies(user);

  let deletedFirestoreDocuments = 0;
  const failures: string[] = [];
  for (const collectionName of USER_DATA_COLLECTIONS) {
    try {
      deletedFirestoreDocuments += await deleteCollectionDocuments(
        user.uid,
        collectionName,
      );
    } catch (error) {
      failures.push(
        `users/${user.uid}/${collectionName}: ${firestoreErrorMessage(error, "delete")}`,
      );
    }
  }

  if (failures.length > 0) {
    throw new SettingsDeletionError(
      "firestore",
      deletedFirestoreDocuments,
      `A exclusão ficou parcial: ${deletedFirestoreDocuments} documento(s) foram removidos. A conta Firebase continua ativa.`,
      failures,
    );
  }

  try {
    const rootReference = doc(db, "users", user.uid);
    const rootSnapshot = await getDoc(rootReference);
    if (rootSnapshot.exists()) {
      await deleteDoc(rootReference);
      deletedFirestoreDocuments += 1;
    }
  } catch (error) {
    throw new SettingsDeletionError(
      "firestore",
      deletedFirestoreDocuments,
      `As coleções foram removidas, mas o documento principal do Firestore não foi confirmado. A conta Firebase continua ativa.`,
      [`users/${user.uid}: ${firestoreErrorMessage(error, "delete")}`],
    );
  }

  try {
    await authService.deleteAccount(user);
  } catch (error) {
    throw new SettingsDeletionError(
      "authentication",
      deletedFirestoreDocuments,
      `Os dados do Firestore foram removidos, mas o Firebase Authentication não confirmou a exclusão. ${error instanceof Error ? error.message : "Tente novamente."}`,
    );
  }

  return { deletedFirestoreDocuments };
}

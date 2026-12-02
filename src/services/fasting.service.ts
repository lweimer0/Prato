import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "@/services/firebase";
import { getCurrentUser } from "@/services/auth.service";
import {
  getFastingProtocol,
  isFastingProtocolId,
} from "@/constants/fasting-protocols";
import type {
  FastingDashboard,
  FastingProtocolId,
  FastingSession,
} from "@/types/fasting";

const historyLimit = 50;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getErrorCode(error: unknown): string {
  return typeof error === "object" && error !== null && "code" in error
    ? String(error.code)
    : "";
}

async function requireUser(expectedUid: string) {
  let user = auth.currentUser;
  if (!user) {
    try {
      user = await getCurrentUser();
    } catch {
      throw new Error("Não foi possível validar sua sessão. Entre novamente.");
    }
  }
  if (!user) throw new Error("Entre na sua conta para usar o jejum.");
  if (user.uid !== expectedUid) {
    throw new Error("Sua sessão mudou. Atualize a página e tente novamente.");
  }
  return user;
}

function firestoreErrorMessage(error: unknown, action: "read" | "write") {
  const code = getErrorCode(error);
  if (code.includes("permission-denied")) {
    return "Seu plano não permite este protocolo ou você não tem permissão para acessar estes registros.";
  }
  if (code.includes("unauthenticated")) {
    return "Entre na sua conta para usar o jejum.";
  }
  if (code.includes("unavailable")) {
    return "O serviço está temporariamente indisponível. Tente novamente.";
  }
  if (error instanceof Error && !code) return error.message;
  return action === "read"
    ? "Não foi possível carregar o histórico de jejum. Tente novamente."
    : "Não foi possível salvar o registro de jejum. Tente novamente.";
}

function mapHistorySession(id: string, value: unknown): FastingSession {
  if (
    !isRecord(value) ||
    !isFastingProtocolId(value.protocolId) ||
    !(value.startedAt instanceof Timestamp) ||
    (value.endedAt !== null && !(value.endedAt instanceof Timestamp))
  ) {
    throw new Error("Um registro de jejum contém dados inválidos.");
  }

  const startedAt = value.startedAt;
  const endedAt = value.endedAt;
  if (
    endedAt instanceof Timestamp &&
    endedAt.toMillis() < startedAt.toMillis()
  ) {
    throw new Error("Um registro de jejum contém horários inconsistentes.");
  }

  return {
    id,
    protocolId: value.protocolId,
    startedAt,
    endedAt,
  };
}

function mapActiveSession(value: unknown): FastingSession {
  if (
    !isRecord(value) ||
    typeof value.sessionId !== "string" ||
    !value.sessionId ||
    !isFastingProtocolId(value.protocolId) ||
    !(value.startedAt instanceof Timestamp)
  ) {
    throw new Error("O jejum ativo contém dados inválidos.");
  }

  return {
    id: value.sessionId,
    protocolId: value.protocolId,
    startedAt: value.startedAt,
    endedAt: null,
  };
}

function getCurrentSessionRef(uid: string) {
  return doc(db, "users", uid, "fasting", "current");
}

function getHistoryCollection(uid: string) {
  return collection(db, "users", uid, "fastingLog");
}

export async function getFastingDashboard(
  expectedUid: string,
): Promise<FastingDashboard> {
  const user = await requireUser(expectedUid);

  try {
    const [activeSnapshot, historySnapshot] = await Promise.all([
      getDoc(getCurrentSessionRef(user.uid)),
      getDocs(
        query(
          getHistoryCollection(user.uid),
          orderBy("startedAt", "desc"),
          limit(historyLimit),
        ),
      ),
    ]);

    const activeSession = activeSnapshot.exists()
      ? mapActiveSession(activeSnapshot.data({ serverTimestamps: "estimate" }))
      : null;
    const history = historySnapshot.docs.map((document) =>
      mapHistorySession(
        document.id,
        document.data({ serverTimestamps: "estimate" }),
      ),
    );

    if (
      activeSession &&
      !history.some(
        (session) =>
          session.id === activeSession.id &&
          session.protocolId === activeSession.protocolId &&
          session.endedAt === null,
      )
    ) {
      throw new Error("O jejum ativo não corresponde ao histórico salvo.");
    }

    return {
      activeSession,
      history: history.filter((session) => session.id !== activeSession?.id),
    };
  } catch (error) {
    throw new Error(firestoreErrorMessage(error, "read"));
  }
}

export async function startFasting(
  protocolId: FastingProtocolId,
  expectedUid: string,
): Promise<void> {
  const protocol = getFastingProtocol(protocolId);
  if (!protocol) throw new Error("Selecione um protocolo de jejum válido.");

  const user = await requireUser(expectedUid);
  const currentRef = getCurrentSessionRef(user.uid);
  const historyRef = doc(getHistoryCollection(user.uid));

  try {
    await runTransaction(db, async (transaction) => {
      const currentSnapshot = await transaction.get(currentRef);
      if (currentSnapshot.exists()) {
        throw new Error("Já existe um jejum em andamento.");
      }

      transaction.set(historyRef, {
        protocolId: protocol.id,
        startedAt: serverTimestamp(),
        endedAt: null,
      });
      transaction.set(currentRef, {
        sessionId: historyRef.id,
        protocolId: protocol.id,
        startedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    throw new Error(firestoreErrorMessage(error, "write"));
  }
}

export async function finishFasting(expectedUid: string): Promise<void> {
  const user = await requireUser(expectedUid);
  const currentRef = getCurrentSessionRef(user.uid);

  try {
    await runTransaction(db, async (transaction) => {
      const currentSnapshot = await transaction.get(currentRef);
      if (!currentSnapshot.exists()) {
        throw new Error("Não há um jejum ativo para finalizar.");
      }

      const activeSession = mapActiveSession(
        currentSnapshot.data({ serverTimestamps: "estimate" }),
      );
      const historyRef = doc(
        getHistoryCollection(user.uid),
        activeSession.id,
      );
      const historySnapshot = await transaction.get(historyRef);
      if (!historySnapshot.exists()) {
        throw new Error("O registro do jejum ativo não foi encontrado.");
      }

      const historySession = mapHistorySession(
        historySnapshot.id,
        historySnapshot.data({ serverTimestamps: "estimate" }),
      );
      if (
        historySession.endedAt !== null ||
        historySession.protocolId !== activeSession.protocolId
      ) {
        throw new Error("O registro ativo não pode ser finalizado.");
      }

      transaction.update(historyRef, { endedAt: serverTimestamp() });
      transaction.delete(currentRef);
    });
  } catch (error) {
    throw new Error(firestoreErrorMessage(error, "write"));
  }
}

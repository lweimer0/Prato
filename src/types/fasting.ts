import type { Timestamp } from "firebase/firestore";

export type FastingProtocolId =
  | "12-12"
  | "14-10"
  | "16-8"
  | "18-6"
  | "20-4"
  | "omad";

export type FastingProtocolAccess = "free" | "premium";

export type FastingProtocol = {
  id: FastingProtocolId;
  name: string;
  fastingHours: number;
  eatingHours: number;
  access: FastingProtocolAccess;
  description: string;
};

export type FastingSession = {
  id: string;
  protocolId: FastingProtocolId;
  startedAt: Timestamp;
  endedAt: Timestamp | null;
};

export type FastingDashboard = {
  activeSession: FastingSession | null;
  history: FastingSession[];
};

import type { FastingProtocol, FastingProtocolId } from "@/types/fasting";

export const fastingProtocols: readonly FastingProtocol[] = [
  {
    id: "12-12",
    name: "12:12",
    fastingHours: 12,
    eatingHours: 12,
    access: "premium",
    description: "12 horas de jejum e 12 horas de janela alimentar.",
  },
  {
    id: "14-10",
    name: "14:10",
    fastingHours: 14,
    eatingHours: 10,
    access: "premium",
    description: "14 horas de jejum e 10 horas de janela alimentar.",
  },
  {
    id: "16-8",
    name: "16:8",
    fastingHours: 16,
    eatingHours: 8,
    access: "free",
    description: "16 horas de jejum e 8 horas de janela alimentar.",
  },
  {
    id: "18-6",
    name: "18:6",
    fastingHours: 18,
    eatingHours: 6,
    access: "premium",
    description: "18 horas de jejum e 6 horas de janela alimentar.",
  },
  {
    id: "20-4",
    name: "20:4",
    fastingHours: 20,
    eatingHours: 4,
    access: "premium",
    description: "20 horas de jejum e 4 horas de janela alimentar.",
  },
  {
    id: "omad",
    name: "OMAD (23:1)",
    fastingHours: 23,
    eatingHours: 1,
    access: "premium",
    description: "Uma janela alimentar de 1 hora por ciclo de 24 horas.",
  },
];

export function getFastingProtocol(
  protocolId: unknown,
): FastingProtocol | undefined {
  return fastingProtocols.find((protocol) => protocol.id === protocolId);
}

export function isFastingProtocolId(
  protocolId: unknown,
): protocolId is FastingProtocolId {
  return getFastingProtocol(protocolId) !== undefined;
}

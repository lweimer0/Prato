import type { WorkoutRoutine } from "@/types/workout";

export const workoutRoutines: readonly WorkoutRoutine[] = [
  {
    id: "pausa-de-movimento",
    title: "Pausa de movimento",
    summary:
      "Uma sequência geral, sem equipamento, para alternar movimentos leves durante uma pausa.",
    durationMinutes: 5,
    access: "premium",
    steps: [
      "Escolha uma posição estável, em pé ou sentada, que seja confortável para você.",
      "Faça movimentos lentos e suaves de braços e pernas dentro de uma amplitude confortável.",
      "Interrompa se surgir dor, tontura ou desconforto; este roteiro não é individualizado.",
    ],
  },
  {
    id: "mobilidade-sem-carga",
    title: "Mobilidade sem carga",
    summary:
      "Um roteiro curto para explorar movimentos confortáveis de ombros, cotovelos e punhos.",
    durationMinutes: 6,
    access: "premium",
    steps: [
      "Sente-se ou fique em pé com apoio disponível, se necessário.",
      "Movimente ombros, cotovelos e punhos devagar, sem forçar o fim da amplitude.",
      "Faça pausas sempre que precisar e não continue diante de dor ou mal-estar.",
    ],
  },
  {
    id: "caminhada-no-lugar",
    title: "Caminhada no lugar",
    summary:
      "Uma ideia de movimento leve, adaptável ao espaço disponível e sem metas universais.",
    durationMinutes: 8,
    access: "premium",
    steps: [
      "Escolha uma superfície estável e deixe o espaço ao redor livre.",
      "Caminhe no lugar em um ritmo confortável, mantendo apoio próximo se isso ajudar na estabilidade.",
      "Pare se sentir dor, tontura ou falta de ar incomum; ajuste a atividade às suas condições e orientações profissionais.",
    ],
  },
];

export function getWorkoutRoutinePreviews() {
  return workoutRoutines.map(
    ({ id, title, summary, durationMinutes, access }) => ({
      id,
      title,
      summary,
      durationMinutes,
      access,
    }),
  );
}

export function getWorkoutRoutine(
  id: string,
  hasPremiumAccess: boolean,
): WorkoutRoutine | null {
  if (!hasPremiumAccess) return null;
  return workoutRoutines.find((routine) => routine.id === id) ?? null;
}

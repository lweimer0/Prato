import { WorkoutPage } from "@/components/workout/workout-page";
import { EntitlementGate } from "@/components/entitlements/entitlement-gate";
import { getWorkoutRoutinePreviews } from "@/features/workout/workout-content";

export default function WorkoutRoute() {
  return (
    <EntitlementGate
      feature="workout"
      title="Acompanhamento de treino"
      description="Acesse seus registros de atividade e a integração Fitbit no plano Premium."
    >
      <WorkoutPage routines={getWorkoutRoutinePreviews()} />
    </EntitlementGate>
  );
}

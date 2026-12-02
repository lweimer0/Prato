import { NextResponse } from "next/server";
import { WorkoutIntegrationError } from "@/features/workout/server/fitbit-server";

export function workoutJson(
  body: unknown,
  status = 200,
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export function workoutErrorResponse(error: unknown): NextResponse {
  if (error instanceof WorkoutIntegrationError) {
    return workoutJson(
      { code: error.code, message: error.message },
      error.statusCode,
    );
  }
  return workoutJson(
    {
      code: "workout_request_failed",
      message: "Não foi possível concluir a solicitação. Tente novamente.",
    },
    500,
  );
}

import { NextRequest } from "next/server";
import {
  FITBIT_TOKEN_COOKIE,
  decodeFitbitTokenCookie,
  encodeFitbitTokenCookie,
  fitbitCookieOptions,
  getFitbitConfig,
  getFitbitDailyMetrics,
  requireWorkoutAccess,
  WorkoutIntegrationError,
} from "@/features/workout/server/fitbit-server";
import { isValidDiaryDate } from "@/features/diary/date";
import {
  workoutErrorResponse,
  workoutJson,
} from "@/app/api/workout/fitbit/responses";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const uid = await requireWorkoutAccess(request);
    const localDate = request.nextUrl.searchParams.get("date") ?? "";
    if (!isValidDiaryDate(localDate)) {
      throw new WorkoutIntegrationError(
        "workout_date_invalid",
        400,
        "A data selecionada não é válida.",
      );
    }

    getFitbitConfig();
    const tokens = decodeFitbitTokenCookie(
      request.cookies.get(FITBIT_TOKEN_COOKIE)?.value,
    );
    if (!tokens) {
      throw new WorkoutIntegrationError(
        "fitbit_not_connected",
        409,
        "Conecte o Fitbit ou informe os dados manualmente.",
      );
    }
    if (tokens.uid !== uid) {
      throw new WorkoutIntegrationError(
        "fitbit_account_mismatch",
        403,
        "A conexão Fitbit pertence a outra conta do Prato.",
      );
    }

    const result = await getFitbitDailyMetrics(tokens, localDate);
    const response = workoutJson(result.metrics);
    if (result.tokens !== tokens) {
      response.cookies.set(
        FITBIT_TOKEN_COOKIE,
        encodeFitbitTokenCookie(result.tokens),
        fitbitCookieOptions(30 * 24 * 60 * 60),
      );
    }
    return response;
  } catch (error) {
    return workoutErrorResponse(error);
  }
}

import { NextRequest } from "next/server";
import {
  FITBIT_TOKEN_COOKIE,
  WorkoutIntegrationError,
  decodeFitbitTokenCookie,
  fitbitCookieOptions,
  getFitbitConfig,
  requireWorkoutAccess,
} from "@/features/workout/server/fitbit-server";
import { workoutErrorResponse, workoutJson } from "@/app/api/workout/fitbit/responses";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const uid = await requireWorkoutAccess(request);
    try {
      getFitbitConfig();
    } catch (error) {
      if (error instanceof WorkoutIntegrationError) {
        return workoutJson({
          configured: false,
          connected: false,
          scopes: [],
          message: error.message,
        });
      }
      throw error;
    }

    let tokens: ReturnType<typeof decodeFitbitTokenCookie>;
    try {
      tokens = decodeFitbitTokenCookie(
        request.cookies.get(FITBIT_TOKEN_COOKIE)?.value,
      );
    } catch (error) {
      if (
        error instanceof WorkoutIntegrationError &&
        error.code === "fitbit_session_invalid"
      ) {
        const response = workoutJson({
          configured: true,
          connected: false,
          scopes: [],
          message: "Reconecte sua conta Fitbit.",
        });
        response.cookies.set(
          FITBIT_TOKEN_COOKIE,
          "",
          fitbitCookieOptions(0),
        );
        return response;
      }
      throw error;
    }
    if (!tokens || tokens.uid !== uid) {
      const response = workoutJson({
        configured: true,
        connected: false,
        scopes: [],
      });
      if (tokens) {
        response.cookies.set(FITBIT_TOKEN_COOKIE, "", fitbitCookieOptions(0));
      }
      return response;
    }
    return workoutJson({
      configured: true,
      connected: true,
      scopes: tokens.scopes,
    });
  } catch (error) {
    return workoutErrorResponse(error);
  }
}

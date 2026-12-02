import { NextResponse } from "next/server";
import {
  FITBIT_STATE_COOKIE,
  createFitbitAuthorization,
  fitbitCookieOptions,
  requireWorkoutAccess,
} from "@/features/workout/server/fitbit-server";
import { workoutErrorResponse } from "@/app/api/workout/fitbit/responses";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const uid = await requireWorkoutAccess(request);
    const { authorizationUrl, stateCookie } =
      await createFitbitAuthorization(uid);
    const response = NextResponse.json(
      { authorizationUrl },
      { headers: { "Cache-Control": "no-store" } },
    );
    response.cookies.set(
      FITBIT_STATE_COOKIE,
      stateCookie,
      fitbitCookieOptions(10 * 60),
    );
    return response;
  } catch (error) {
    return workoutErrorResponse(error);
  }
}

import {
  FITBIT_STATE_COOKIE,
  FITBIT_TOKEN_COOKIE,
  fitbitCookieOptions,
  getRequestFirebaseUid,
} from "@/features/workout/server/fitbit-server";
import {
  workoutErrorResponse,
  workoutJson,
} from "@/app/api/workout/fitbit/responses";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    await getRequestFirebaseUid(request);
    const response = workoutJson({ disconnected: true });
    response.cookies.set(FITBIT_TOKEN_COOKIE, "", fitbitCookieOptions(0));
    response.cookies.set(FITBIT_STATE_COOKIE, "", fitbitCookieOptions(0));
    return response;
  } catch (error) {
    return workoutErrorResponse(error);
  }
}

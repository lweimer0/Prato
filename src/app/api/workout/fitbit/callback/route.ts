import { NextRequest, NextResponse } from "next/server";
import {
  FITBIT_COOKIE_PATH,
  FITBIT_STATE_COOKIE,
  FITBIT_TOKEN_COOKIE,
  FITBIT_TOKEN_COOKIE_MAX_AGE,
  encodeFitbitTokenCookie,
  exchangeFitbitAuthorizationCode,
  fitbitCookieOptions,
  getFitbitConfig,
  readFitbitOAuthState,
  WorkoutIntegrationError,
} from "@/features/workout/server/fitbit-server";
import { AUTH_SESSION_COOKIE_NAME } from "@/features/auth/session-cookie";
import { hasEntitlement } from "@/features/entitlements/entitlements.server";
import { verifyFirebaseAccount } from "@/services/food-providers.server";

export const runtime = "nodejs";

function workoutRedirect(request: NextRequest, result: string) {
  let baseUrl = request.nextUrl.origin;
  try {
    baseUrl = new URL(getFitbitConfig().redirectUri).origin;
  } catch {
    // Keep the redirect on the current origin if server configuration is unavailable.
  }
  const redirectUrl = new URL("/workout", baseUrl);
  redirectUrl.searchParams.set("fitbit", result);
  return NextResponse.redirect(redirectUrl);
}

export async function GET(request: NextRequest) {
  const returnedState = request.nextUrl.searchParams.get("state") ?? "";
  const oauthError = request.nextUrl.searchParams.get("error");
  let response = workoutRedirect(
    request,
    oauthError ? "denied" : "error",
  );

  try {
    const session = readFitbitOAuthState(
      request.cookies.get(FITBIT_STATE_COOKIE)?.value,
      returnedState,
    );
    if (oauthError) {
      response = workoutRedirect(request, "denied");
    } else {
      const idToken = request.cookies.get(AUTH_SESSION_COOKIE_NAME)?.value;
      const account = idToken
        ? await verifyFirebaseAccount(idToken)
        : null;
      if (
        !account ||
        account.uid !== session.uid ||
        !hasEntitlement(account.customAttributes, "workout")
      ) {
        throw new WorkoutIntegrationError(
          "workout_premium_required",
          403,
          "A conexão Fitbit exige acesso Premium e uma sessão ativa.",
        );
      }
      const code = request.nextUrl.searchParams.get("code") ?? "";
      const tokens = await exchangeFitbitAuthorizationCode(
        code,
        session.verifier,
        session.uid,
      );
      response = workoutRedirect(request, "connected");
      response.cookies.set(
        FITBIT_TOKEN_COOKIE,
        encodeFitbitTokenCookie(tokens),
        fitbitCookieOptions(FITBIT_TOKEN_COOKIE_MAX_AGE),
      );
    }
  } catch {
    response = workoutRedirect(request, oauthError ? "denied" : "error");
  }

  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(
    FITBIT_STATE_COOKIE,
    "",
    {
      ...fitbitCookieOptions(0),
      path: FITBIT_COOKIE_PATH,
    },
  );
  return response;
}

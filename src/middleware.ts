import { NextResponse, type NextRequest } from "next/server";
import { AUTH_SESSION_COOKIE_NAME } from "@/features/auth/session-cookie";

async function isValidFirebaseSession(
  idToken: string,
): Promise<"valid" | "invalid" | "unavailable"> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  if (!apiKey) return "unavailable";
  if (idToken.length < 20 || idToken.length > 3_500) return "invalid";

  let response: Response;
  try {
    response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
        cache: "no-store",
      },
    );
  } catch {
    return "unavailable";
  }

  if (!response.ok) {
    return response.status >= 500 ? "unavailable" : "invalid";
  }
  const body: unknown = await response.json().catch(() => null);
  if (
    typeof body !== "object" ||
    body === null ||
    !("users" in body) ||
    !Array.isArray(body.users)
  ) {
    return "invalid";
  }
  const account: unknown = body.users[0];
  if (typeof account !== "object" || account === null || !("localId" in account)) {
    return "invalid";
  }
  return typeof account.localId === "string" &&
    (!("disabled" in account) || account.disabled !== true)
    ? "valid"
    : "invalid";
}

export async function middleware(request: NextRequest) {
  const idToken = request.cookies.get(AUTH_SESSION_COOKIE_NAME)?.value;
  if (!idToken) {
    const login = new URL("/login", request.url);
    login.searchParams.set(
      "next",
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
    );
    return NextResponse.redirect(login);
  }

  const sessionState = await isValidFirebaseSession(idToken);
  if (sessionState === "unavailable") {
    return new NextResponse(
      "Não foi possível validar sua sessão no momento. Tente novamente.",
      {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
  if (sessionState !== "valid") {
    const login = new URL("/login", request.url);
    login.searchParams.set(
      "next",
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
    );
    const response = NextResponse.redirect(login);
    response.cookies.set(AUTH_SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
    return response;
  }

  const response = NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  return response;
}

export const config = {
  matcher: [
    "/diary/:path*",
    "/tracking/:path*",
    "/goals/:path*",
    "/fasting/:path*",
    "/food-log/:path*",
    "/recipes/:path*",
    "/education/:path*",
    "/workout/:path*",
    "/gamification/:path*",
    "/ai-coach/:path*",
    "/settings/:path*",
  ],
};

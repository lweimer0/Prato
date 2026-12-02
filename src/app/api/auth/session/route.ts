import { NextResponse } from "next/server";
import {
  AUTH_SESSION_COOKIE_MAX_AGE_SECONDS,
  AUTH_SESSION_COOKIE_NAME,
} from "@/features/auth/session-cookie";
import { verifyFirebaseAccount } from "@/services/food-providers.server";

export const runtime = "nodejs";

function response(body: unknown, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 12_000) {
    return response({ message: "A solicitação de sessão é inválida." }, 413);
  }

  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 12_000) {
      return response({ message: "A solicitação de sessão é inválida." }, 413);
    }
    body = JSON.parse(raw);
  } catch {
    return response({ message: "A solicitação de sessão é inválida." }, 400);
  }

  if (
    !isRecord(body) ||
    Object.keys(body).length !== 1 ||
    typeof body.idToken !== "string" ||
    body.idToken.length < 20 ||
    body.idToken.length > 3_500
  ) {
    return response({ message: "A sessão Firebase é inválida." }, 400);
  }

  try {
    const account = await verifyFirebaseAccount(body.idToken);
    if (!account) {
      return response({ message: "Entre novamente para continuar." }, 401);
    }

    const result = response({ authenticated: true }, 200);
    result.cookies.set(AUTH_SESSION_COOKIE_NAME, body.idToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: AUTH_SESSION_COOKIE_MAX_AGE_SECONDS,
    });
    return result;
  } catch {
    return response(
      { message: "Não foi possível validar sua sessão. Tente novamente." },
      503,
    );
  }
}

export async function DELETE() {
  const result = response({ authenticated: false }, 200);
  result.cookies.set(AUTH_SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return result;
}

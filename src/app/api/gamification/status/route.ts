import { NextResponse } from "next/server";
import { isPremiumGamificationEntitled } from "@/features/gamification/server/gamification.server";
import { verifyFirebaseAccount } from "@/services/food-providers.server";

export const runtime = "nodejs";

function response(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET(request: Request) {
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) {
    return response(
      { message: "Entre na sua conta para acessar a gamificação." },
      401,
    );
  }

  try {
    const account = await verifyFirebaseAccount(token);
    if (!account) {
      return response({ message: "Sua sessão expirou. Entre novamente." }, 401);
    }

    const hasPremiumAccess = isPremiumGamificationEntitled(
      account.customAttributes,
    );
    return response({
      hasPremiumAccess,
      message: hasPremiumAccess
        ? null
        : "A gamificação é exclusiva Premium e precisa ser liberada por uma autorização confiável.",
    });
  } catch {
    return response(
      { message: "Não foi possível verificar seu acesso. Tente novamente." },
      503,
    );
  }
}

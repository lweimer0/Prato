import { NextResponse } from "next/server";
import { verifyFirebaseAccount } from "@/services/food-providers.server";
import {
  getAiCoachQuota,
  isMaxAiCoachEntitled,
} from "@/features/ai-coach/server/ai-coach.server";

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
    return response({ message: "Entre na sua conta para acessar o AI Coach." }, 401);
  }

  try {
    const account = await verifyFirebaseAccount(token);
    if (!account) {
      return response({ message: "Sua sessão expirou. Entre novamente." }, 401);
    }

    const hasMaxAccess = isMaxAiCoachEntitled(account.customAttributes);
    const configured = Boolean(process.env.GEMINI_API_KEY?.trim());
    return response({
      hasMaxAccess,
      configured,
      quota: hasMaxAccess ? getAiCoachQuota(account.uid) : null,
      message: !hasMaxAccess
        ? "O AI Coach exige acesso Max confirmado por uma autorização confiável."
        : !configured
          ? "O AI Coach não está configurado neste servidor. Defina GEMINI_API_KEY."
          : null,
    });
  } catch (error) {
    return response(
      {
        message:
          error instanceof Error
            ? error.message
            : "Não foi possível validar sua sessão. Tente novamente.",
      },
      503,
    );
  }
}

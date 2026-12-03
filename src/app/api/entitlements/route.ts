import { NextResponse } from "next/server";
import { getEntitlementResult } from "@/features/entitlements/entitlements.server";
import { isEntitlementFeature } from "@/features/entitlements/entitlements";
import { verifyFirebaseAccount } from "@/services/food-providers.server";

export const runtime = "nodejs";

function response(body: unknown, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET(request: Request) {
  const feature = new URL(request.url).searchParams.get("feature");
  if (!feature || !isEntitlementFeature(feature)) {
    return response({ message: "O recurso solicitado não é válido." }, 400);
  }

  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) {
    return response(
      { message: "Entre na sua conta para verificar seu acesso." },
      401,
    );
  }

  try {
    const account = await verifyFirebaseAccount(token);
    if (!account) {
      return response({ message: "Sua sessão expirou. Entre novamente." }, 401);
    }
    return response(getEntitlementResult(account.customAttributes, feature), 200);
  } catch (error) {
    return response(
      {
        message:
          error instanceof Error
            ? error.message
            : "Não foi possível verificar seu acesso. Tente novamente.",
      },
      503,
    );
  }
}

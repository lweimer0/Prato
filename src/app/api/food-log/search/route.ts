import { NextResponse } from "next/server";
import {
  consumeRateLimit,
  searchFoodProviders,
  verifyFirebaseIdToken,
} from "@/services/food-providers.server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";
  if (!token) {
    return NextResponse.json(
      { message: "Entre na sua conta para buscar alimentos." },
      { status: 401 },
    );
  }

  try {
    const uid = await verifyFirebaseIdToken(token);
    if (!uid) {
      return NextResponse.json(
        { message: "Sua sessão expirou. Entre novamente." },
        { status: 401 },
      );
    }

    const url = new URL(request.url);
    const barcode = url.searchParams.get("barcode")?.trim() || undefined;
    const query = url.searchParams.get("q")?.trim() || "";
    const requestedSource = url.searchParams.get("source");
    if (
      requestedSource &&
      requestedSource !== "all" &&
      requestedSource !== "open-food-facts" &&
      requestedSource !== "usda"
    ) {
      return NextResponse.json(
        { message: "A fonte de busca informada não é válida." },
        { status: 400 },
      );
    }
    if (
      barcode &&
      requestedSource &&
      requestedSource !== "open-food-facts"
    ) {
      return NextResponse.json(
        { message: "Código de barras pode ser consultado apenas no Open Food Facts." },
        { status: 400 },
      );
    }
    const source =
      requestedSource === "open-food-facts" || requestedSource === "usda"
        ? requestedSource
        : barcode
          ? "open-food-facts"
          : "all";

    if (
      barcode
        ? !/^\d{8,14}$/.test(barcode)
        : query.length < 2 || query.length > 100
    ) {
      return NextResponse.json(
        {
          message: barcode
            ? "O código de barras informado não é válido."
            : query.length > 100
              ? "A busca deve ter até 100 caracteres."
              : "Digite pelo menos 2 caracteres para buscar.",
        },
        { status: 400 },
      );
    }

    const retryAfter = consumeRateLimit(`food-search:${uid}`, 60);
    if (retryAfter !== null) {
      return NextResponse.json(
        { message: `Muitas buscas. Tente novamente em ${retryAfter}s.` },
        { status: 429, headers: { "Retry-After": String(retryAfter) } },
      );
    }

    const result = await searchFoodProviders({ query, barcode, source });
    return NextResponse.json(result, {
      headers: { "Cache-Control": "private, max-age=60" },
    });
  } catch (error) {
    return NextResponse.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "Não foi possível validar sua sessão. Tente novamente.",
      },
      { status: 503 },
    );
  }
}

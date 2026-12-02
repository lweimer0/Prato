import { NextResponse } from "next/server";
import type { FoodProduct } from "@/types/food-log";
import {
  consumeRateLimit,
  verifyFirebaseIdToken,
} from "@/services/food-providers.server";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

type GeminiFood = Record<string, unknown> & { name: string };

function numberOrUndefined(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseGeminiFoods(text: string): FoodProduct[] {
  let decoded: unknown;
  try {
    decoded = JSON.parse(text) as unknown;
  } catch {
    throw new Error("A análise retornou um formato inesperado. Tente outra foto.");
  }

  if (!isRecord(decoded) || !Array.isArray(decoded.items)) {
    throw new Error("Não conseguimos identificar alimentos nesta imagem.");
  }

  const foods = decoded.items
    .filter(
      (item): item is GeminiFood =>
        isRecord(item) &&
        typeof item.name === "string" &&
        item.name.trim().length > 0,
    )
    .slice(0, 10);

  return foods.map((item, index) => {
    const portion = numberOrUndefined(item.estimated_portion_grams);
    return {
      id: `gemini:${index}:${item.name.toLowerCase()}`,
      name: item.name.trim(),
      brand: typeof item.brand === "string" ? item.brand.trim() : undefined,
      source: "gemini" as const,
      servingGrams:
        portion !== undefined && portion > 0 && portion <= 5000
          ? Math.round(portion)
          : undefined,
      servingDescription: portion
        ? `Porção estimada: ${Math.round(portion)} g`
        : "Porção estimada por IA",
      nutritionPer100g: {
        calories: numberOrUndefined(item.calories_per_100g),
        proteinGrams: numberOrUndefined(item.protein_grams_per_100g),
        carbohydrateGrams: numberOrUndefined(
          item.carbohydrates_grams_per_100g,
        ),
        fatGrams: numberOrUndefined(item.fat_grams_per_100g),
      },
    };
  });
}

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";
  if (!token) {
    return NextResponse.json(
      { message: "Entre na sua conta para analisar uma foto." },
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

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { message: "A análise por foto não está configurada neste servidor." },
        { status: 503 },
      );
    }

    const contentLength = Number(request.headers.get("content-length"));
    if (
      Number.isFinite(contentLength) &&
      contentLength > MAX_IMAGE_BYTES + 128 * 1024
    ) {
      return NextResponse.json(
        { message: "A foto deve ter até 8 MB." },
        { status: 413 },
      );
    }

    const retryAfter = consumeRateLimit(`gemini-analysis:${uid}`, 8);
    if (retryAfter !== null) {
      return NextResponse.json(
        {
          message: `Você atingiu o limite de análises. Tente novamente em ${retryAfter}s.`,
        },
        { status: 429, headers: { "Retry-After": String(retryAfter) } },
      );
    }

    const formData = await request.formData();
    const image = formData.get("image");
    if (!(image instanceof Blob)) {
      return NextResponse.json(
        { message: "Selecione uma foto para analisar." },
        { status: 400 },
      );
    }
    if (!allowedImageTypes.has(image.type)) {
      return NextResponse.json(
        { message: "Use uma imagem JPG, PNG ou WebP." },
        { status: 415 },
      );
    }
    if (image.size === 0 || image.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { message: "A foto deve ter até 8 MB." },
        { status: 413 },
      );
    }

    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const imageBase64 = Buffer.from(await image.arrayBuffer()).toString("base64");
    let geminiResponse: Response;
    try {
      geminiResponse = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: "Identifique apenas os alimentos visíveis na foto. Não invente itens que não estejam claros. Responda somente no JSON solicitado. Para cada alimento, estime a porção visível em gramas e os nutrientes por 100 g (calorias kcal, proteína, carboidratos e gordura em gramas). São estimativas aproximadas, não aconselhamento nutricional.",
                  },
                  {
                    inline_data: {
                      mime_type: image.type,
                      data: imageBase64,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              responseMimeType: "application/json",
              responseSchema: {
                type: "OBJECT",
                properties: {
                  items: {
                    type: "ARRAY",
                    items: {
                      type: "OBJECT",
                      properties: {
                        name: { type: "STRING" },
                        brand: { type: "STRING" },
                        estimated_portion_grams: { type: "NUMBER" },
                        calories_per_100g: { type: "NUMBER" },
                        protein_grams_per_100g: { type: "NUMBER" },
                        carbohydrates_grams_per_100g: { type: "NUMBER" },
                        fat_grams_per_100g: { type: "NUMBER" },
                      },
                      required: [
                        "name",
                        "estimated_portion_grams",
                        "calories_per_100g",
                        "protein_grams_per_100g",
                        "carbohydrates_grams_per_100g",
                        "fat_grams_per_100g",
                      ],
                    },
                  },
                },
                required: ["items"],
              },
            },
          }),
          cache: "no-store",
        },
      );
    } catch {
      return NextResponse.json(
        { message: "Não foi possível conectar ao serviço de análise. Tente novamente." },
        { status: 502 },
      );
    }

    if (!geminiResponse.ok) {
      return NextResponse.json(
        {
          message:
            geminiResponse.status === 429
              ? "O serviço de análise está ocupado. Tente novamente mais tarde."
              : "Não foi possível analisar a foto. Tente novamente.",
        },
        { status: geminiResponse.status === 429 ? 429 : 502 },
      );
    }

    const responseBody = (await geminiResponse.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const text = responseBody.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? "")
      .join("")
      .trim();
    if (!text) {
      return NextResponse.json(
        { message: "Não conseguimos identificar alimentos nesta imagem." },
        { status: 422 },
      );
    }

    const items = parseGeminiFoods(text);
    return NextResponse.json({
      items,
      warnings: [
        "Os alimentos e valores nutricionais são estimativas de IA. Confira antes de registrar.",
      ],
    });
  } catch (error) {
    return NextResponse.json(
      {
        message:
          error instanceof Error &&
          (error.message.startsWith("A autenticação Firebase") ||
            error.message.startsWith("Não foi possível validar sua sessão") ||
            error.message.startsWith("A análise retornou") ||
            error.message.startsWith("Não conseguimos identificar"))
            ? error.message
            : "Não foi possível analisar a foto. Tente novamente.",
      },
      { status: 503 },
    );
  }
}

import { NextResponse } from "next/server";
import { isValidDiaryDate } from "@/features/diary/date";
import {
  AiCoachServerError,
  generateAiCoachReply,
  isMaxAiCoachEntitled,
} from "@/features/ai-coach/server/ai-coach.server";
import {
  consumeRateLimit,
  verifyFirebaseAccount,
} from "@/services/food-providers.server";
import type { AiCoachContext, AiCoachMessage } from "@/types/ai-coach";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BODY_BYTES = 16 * 1024;
const MAX_MESSAGES = 12;
const MAX_MESSAGE_LENGTH = 1_200;
const MAX_TOTAL_MESSAGE_LENGTH = 6_000;

function response(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function readJsonBody(request: Request): Promise<unknown> {
  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    throw new AiCoachServerError(
      "request_too_large",
      413,
      "A conversa está muito longa. Reduza o histórico e tente novamente.",
    );
  }

  const reader = request.body?.getReader();
  if (!reader) {
    throw new AiCoachServerError(
      "request_invalid",
      400,
      "A solicitação está vazia ou inválida.",
    );
  }

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new AiCoachServerError(
        "request_too_large",
        413,
        "A conversa está muito longa. Reduza o histórico e tente novamente.",
      );
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    throw new AiCoachServerError(
      "request_invalid",
      400,
      "A solicitação está em um formato inválido.",
    );
  }
}

function readNumber(
  value: unknown,
  label: string,
  min: number,
  max: number,
): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < min ||
    value > max
  ) {
    throw new AiCoachServerError(
      "context_invalid",
      400,
      `O contexto informado contém um valor inválido (${label}).`,
    );
  }
  return value;
}

function readNullableNumber(
  value: unknown,
  label: string,
  min: number,
  max: number,
): number | null {
  return value === null ? null : readNumber(value, label, min, max);
}

function parseMessages(value: unknown): AiCoachMessage[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_MESSAGES) {
    throw new AiCoachServerError(
      "messages_invalid",
      400,
      "Envie até 12 mensagens de conversa.",
    );
  }
  let totalLength = 0;
  let previousRole: AiCoachMessage["role"] | null = null;
  const messages: AiCoachMessage[] = [];
  const inputMessages: unknown[] = value;
  for (const [index, message] of inputMessages.entries()) {
    if (
      !isRecord(message) ||
      (message.role !== "user" && message.role !== "assistant") ||
      typeof message.content !== "string"
    ) {
      throw new AiCoachServerError(
        "messages_invalid",
        400,
        "A conversa contém uma mensagem inválida.",
      );
    }
    const content = message.content
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
      .trim();
    if (
      !content ||
      content.length > MAX_MESSAGE_LENGTH ||
      (index === 0 && message.role !== "user") ||
      message.role === previousRole
    ) {
      throw new AiCoachServerError(
        "messages_invalid",
        400,
        "As mensagens devem alternar entre usuário e assistente e ter até 1.200 caracteres.",
      );
    }
    totalLength += content.length;
    previousRole = message.role;
    messages.push({ role: message.role, content });
  }

  if (
    totalLength > MAX_TOTAL_MESSAGE_LENGTH ||
    messages[messages.length - 1]?.role !== "user"
  ) {
    throw new AiCoachServerError(
      "messages_invalid",
      400,
      "Envie uma pergunta de até 6.000 caracteres no total.",
    );
  }
  return messages;
}

function parseProfile(value: unknown): AiCoachContext["profile"] {
  if (value === null) return null;
  if (!isRecord(value)) {
    throw new AiCoachServerError(
      "context_invalid",
      400,
      "O perfil enviado está inválido.",
    );
  }
  if (
    (value.calculationSex !== "male" && value.calculationSex !== "female") ||
    typeof value.activityLevel !== "string" ||
    ![
      "sedentary",
      "lightly-active",
      "moderately-active",
      "very-active",
      "extra-active",
    ].includes(value.activityLevel)
  ) {
    throw new AiCoachServerError(
      "context_invalid",
      400,
      "O perfil enviado está inválido.",
    );
  }
  return {
    calculationSex: value.calculationSex,
    ageYears: readNumber(value.ageYears, "idade", 18, 100),
    heightCm: readNumber(value.heightCm, "altura", 100, 250),
    weightKg: readNumber(value.weightKg, "peso", 25, 350),
    activityLevel: value.activityLevel,
  };
}

function parseTarget(value: unknown): AiCoachContext["target"] {
  if (value === null) return null;
  if (
    !isRecord(value) ||
    (value.direction !== "maintain" &&
      value.direction !== "lose" &&
      value.direction !== "gain")
  ) {
    throw new AiCoachServerError(
      "context_invalid",
      400,
      "As metas enviadas estão inválidas.",
    );
  }
  return {
    direction: value.direction,
    dailyCaloriesKcal: readNumber(
      value.dailyCaloriesKcal,
      "meta calórica",
      0,
      10_000,
    ),
    proteinGrams: readNumber(
      value.proteinGrams,
      "meta de proteína",
      0,
      3_000,
    ),
    carbohydrateGrams: readNumber(
      value.carbohydrateGrams,
      "meta de carboidratos",
      0,
      3_000,
    ),
    fatGrams: readNumber(
      value.fatGrams,
      "meta de gorduras",
      0,
      3_000,
    ),
    fiberTargetGrams:
      value.fiberTargetGrams === null
        ? null
        : readNumber(value.fiberTargetGrams, "meta de fibras", 0, 250),
  };
}

function parseIntake(value: unknown): AiCoachContext["intake"] {
  if (!isRecord(value) || !Array.isArray(value.meals) || value.meals.length > 4) {
    throw new AiCoachServerError(
      "context_invalid",
      400,
      "Os dados de ingestão enviados estão inválidos.",
    );
  }
  let foodCount = 0;
  const mealEntries: unknown[] = value.meals;
  const meals = mealEntries.map((entry) => {
    if (
      !isRecord(entry) ||
      typeof entry.meal !== "string" ||
      !["breakfast", "lunch", "dinner", "snack"].includes(entry.meal) ||
      !Array.isArray(entry.foods) ||
      entry.foods.length > 5
    ) {
      throw new AiCoachServerError(
        "context_invalid",
        400,
        "Os dados de ingestão enviados estão inválidos.",
      );
    }
    foodCount += entry.foods.length;
    const foodEntries: unknown[] = entry.foods;
    const foods = foodEntries.map((food) => {
      if (typeof food !== "string" || food.trim().length === 0 || food.length > 80) {
        throw new AiCoachServerError(
          "context_invalid",
          400,
          "Um alimento no contexto está inválido.",
        );
      }
      return food
        .replace(/[\u0000-\u001F\u007F]/g, " ")
        .trim()
        .slice(0, 80);
    });
    return { meal: entry.meal, foods };
  });
  if (foodCount > 20) {
    throw new AiCoachServerError(
      "context_invalid",
      400,
      "O contexto pode incluir até 20 alimentos.",
    );
  }
  return {
    caloriesKcal: readNullableNumber(
      value.caloriesKcal,
      "calorias ingeridas",
      0,
      100_000,
    ),
    proteinGrams: readNullableNumber(
      value.proteinGrams,
      "proteína ingerida",
      0,
      10_000,
    ),
    carbohydrateGrams: readNullableNumber(
      value.carbohydrateGrams,
      "carboidratos ingeridos",
      0,
      10_000,
    ),
    fatGrams: readNullableNumber(
      value.fatGrams,
      "gorduras ingeridas",
      0,
      10_000,
    ),
    fiberGrams: readNullableNumber(
      value.fiberGrams,
      "fibras ingeridas",
      0,
      10_000,
    ),
    meals,
  };
}

function parseContext(value: unknown): AiCoachContext {
  if (
    !isRecord(value) ||
    typeof value.localDate !== "string" ||
    !isValidDiaryDate(value.localDate)
  ) {
    throw new AiCoachServerError(
      "context_invalid",
      400,
      "A data do contexto está inválida.",
    );
  }
  return {
    localDate: value.localDate,
    profile: parseProfile(value.profile),
    target: parseTarget(value.target),
    intake: parseIntake(value.intake),
  };
}

function parseRequest(value: unknown): {
  messages: AiCoachMessage[];
  context: AiCoachContext;
} {
  if (!isRecord(value)) {
    throw new AiCoachServerError(
      "request_invalid",
      400,
      "A solicitação está em um formato inválido.",
    );
  }
  return {
    messages: parseMessages(value.messages),
    context: parseContext(value.context),
  };
}

function getBearerToken(request: Request): string | null {
  return (
    request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1] ??
    null
  );
}

export async function POST(request: Request) {
  const token = getBearerToken(request);
  if (!token) {
    return response(
      { message: "Entre na sua conta para conversar com o AI Coach." },
      401,
    );
  }

  try {
    const account = await verifyFirebaseAccount(token);
    if (!account) {
      return response({ message: "Sua sessão expirou. Entre novamente." }, 401);
    }
    if (!isMaxAiCoachEntitled(account.customAttributes)) {
      return response(
        {
          code: "max_entitlement_required",
          message:
            "O AI Coach é exclusivo para Max e não há uma autorização Max ativa para esta conta.",
        },
        403,
      );
    }

    const retryAfter = consumeRateLimit(`ai-coach:${account.uid}`, 10);
    if (retryAfter !== null) {
      return response(
        {
          code: "rate_limited",
          message: `Você enviou várias perguntas. Tente novamente em ${retryAfter} segundos.`,
        },
        429,
        { "Retry-After": String(retryAfter) },
      );
    }

    const input = parseRequest(await readJsonBody(request));
    const result = await generateAiCoachReply({
      uid: account.uid,
      ...input,
    });
    return response(result);
  } catch (error) {
    if (error instanceof AiCoachServerError) {
      return response(
        { code: error.code, message: error.message },
        error.statusCode,
        error.retryAfterSeconds
          ? { "Retry-After": String(error.retryAfterSeconds) }
          : {},
      );
    }
    return response(
      {
        code: "ai_coach_request_failed",
        message:
          error instanceof Error &&
          (error.message.startsWith("A autenticação Firebase") ||
            error.message.startsWith("Não foi possível validar sua sessão"))
            ? error.message
            : "Não foi possível processar sua solicitação. Tente novamente.",
      },
      503,
    );
  }
}

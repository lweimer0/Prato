import "server-only";

import {
  createCipheriv,
  createHash,
  createDecipheriv,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import type {
  FitbitDailyMetrics,
  FitbitScope,
} from "@/types/workout";
import type { EntitlementFeature } from "@/features/entitlements/entitlements";
import { hasEntitlement } from "@/features/entitlements/entitlements.server";
import { verifyFirebaseAccount } from "@/services/food-providers.server";

export const FITBIT_STATE_COOKIE = "prato_fitbit_oauth_state";
export const FITBIT_TOKEN_COOKIE = "prato_fitbit_tokens";
export const FITBIT_COOKIE_PATH = "/api/workout/fitbit";

const oauthStateLifetimeMs = 10 * 60 * 1000;
const fitbitAccessTokenLifetimeBufferMs = 60 * 1000;
const fitbitCookieLifetimeSeconds = 30 * 24 * 60 * 60;
const supportedScopes: FitbitScope[] = ["activity", "sleep"];

type FitbitConfig = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
};

type OAuthState = {
  state: string;
  verifier: string;
  uid: string;
  createdAt: number;
};

export type StoredFitbitTokens = {
  uid: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  scopes: FitbitScope[];
};

export class WorkoutIntegrationError extends Error {
  constructor(
    readonly code: string,
    readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "WorkoutIntegrationError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredEnvironmentValue(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new WorkoutIntegrationError(
      "fitbit_not_configured",
      503,
      "A integração Fitbit não está configurada no servidor.",
    );
  }
  return value;
}

function getEncryptionKey(): Buffer {
  const encodedKey = requiredEnvironmentValue("FITBIT_TOKEN_ENCRYPTION_KEY");
  const key = Buffer.from(encodedKey, "base64");
  if (key.length !== 32) {
    throw new WorkoutIntegrationError(
      "fitbit_key_invalid",
      503,
      "A chave de proteção dos tokens Fitbit está inválida no servidor.",
    );
  }
  return key;
}

export function getFitbitConfig(): FitbitConfig {
  const clientId = requiredEnvironmentValue("FITBIT_CLIENT_ID");
  const clientSecret = requiredEnvironmentValue("FITBIT_CLIENT_SECRET");
  const redirectUri = requiredEnvironmentValue("FITBIT_REDIRECT_URI");

  let redirectUrl: URL;
  try {
    redirectUrl = new URL(redirectUri);
  } catch {
    throw new WorkoutIntegrationError(
      "fitbit_redirect_invalid",
      503,
      "A URL de retorno Fitbit está inválida no servidor.",
    );
  }

  if (
    redirectUrl.protocol !== "https:" &&
    !["localhost", "127.0.0.1"].includes(redirectUrl.hostname)
  ) {
    throw new WorkoutIntegrationError(
      "fitbit_redirect_insecure",
      503,
      "A URL de retorno Fitbit deve usar HTTPS fora do ambiente local.",
    );
  }

  getEncryptionKey();
  return { clientId, clientSecret, redirectUri };
}

export function fitbitCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: FITBIT_COOKIE_PATH,
    maxAge,
  };
}

function encryptCookiePayload(value: unknown): string {
  const key = getEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString(
    "base64url",
  );
}

function decryptCookiePayload(value: string): unknown {
  if (!/^[A-Za-z0-9_-]+$/.test(value) || value.length > 8000) {
    throw new WorkoutIntegrationError(
      "fitbit_session_invalid",
      401,
      "A sessão Fitbit é inválida. Conecte sua conta novamente.",
    );
  }

  try {
    const payload = Buffer.from(value, "base64url");
    if (payload.length < 29) throw new Error("Payload curto.");
    const iv = payload.subarray(0, 12);
    const tag = payload.subarray(12, 28);
    const encrypted = payload.subarray(28);
    const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString("utf8");
    return JSON.parse(decrypted) as unknown;
  } catch (error) {
    if (error instanceof WorkoutIntegrationError) throw error;
    throw new WorkoutIntegrationError(
      "fitbit_session_invalid",
      401,
      "A sessão Fitbit é inválida. Conecte sua conta novamente.",
    );
  }
}

export async function getRequestFirebaseUid(
  request: Request,
): Promise<string> {
  return (await getRequestFirebaseAccount(request)).uid;
}

export async function getRequestFirebaseAccount(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) {
    throw new WorkoutIntegrationError(
      "firebase_token_missing",
      401,
      "Entre na sua conta para continuar.",
    );
  }
  try {
    const account = await verifyFirebaseAccount(token);
    if (!account) {
      throw new WorkoutIntegrationError(
        "firebase_token_invalid",
        401,
        "Entre novamente para continuar.",
      );
    }
    return account;
  } catch (error) {
    if (error instanceof WorkoutIntegrationError) throw error;
    throw new WorkoutIntegrationError(
      "firebase_unavailable",
      503,
      "Não foi possível validar sua sessão. Tente novamente.",
    );
  }
}

export async function requireWorkoutAccess(
  request: Request,
  feature: EntitlementFeature = "workout",
): Promise<string> {
  const account = await getRequestFirebaseAccount(request);
  if (!hasEntitlement(account.customAttributes, feature)) {
    throw new WorkoutIntegrationError(
      "workout_premium_required",
      403,
      feature === "workout-personalized"
        ? "Treinos personalizados exigem o plano Max."
        : "Este recurso exige acesso Premium.",
    );
  }
  return account.uid;
}

export async function createFitbitAuthorization(uid: string) {
  const config = getFitbitConfig();
  const verifier = randomBytes(32).toString("base64url");
  const state = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const session: OAuthState = {
    state,
    verifier,
    uid,
    createdAt: Date.now(),
  };
  const authorizationUrl = new URL(
    "https://www.fitbit.com/oauth2/authorize",
  );
  authorizationUrl.searchParams.set("client_id", config.clientId);
  authorizationUrl.searchParams.set("response_type", "code");
  authorizationUrl.searchParams.set("scope", supportedScopes.join(" "));
  authorizationUrl.searchParams.set("state", state);
  authorizationUrl.searchParams.set("code_challenge", challenge);
  authorizationUrl.searchParams.set("code_challenge_method", "S256");
  authorizationUrl.searchParams.set("redirect_uri", config.redirectUri);

  return {
    authorizationUrl: authorizationUrl.toString(),
    stateCookie: encryptCookiePayload(session),
  };
}

function secureStringEquals(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}

export function readFitbitOAuthState(
  cookieValue: string | undefined,
  returnedState: string,
): OAuthState {
  if (!cookieValue || !returnedState || returnedState.length > 256) {
    throw new WorkoutIntegrationError(
      "fitbit_state_invalid",
      400,
      "A autorização Fitbit expirou ou não pôde ser validada.",
    );
  }
  const value = decryptCookiePayload(cookieValue);
  if (
    !isRecord(value) ||
    typeof value.state !== "string" ||
    typeof value.verifier !== "string" ||
    typeof value.uid !== "string" ||
    typeof value.createdAt !== "number" ||
    Date.now() - value.createdAt > oauthStateLifetimeMs ||
    !secureStringEquals(value.state, returnedState)
  ) {
    throw new WorkoutIntegrationError(
      "fitbit_state_invalid",
      400,
      "A autorização Fitbit expirou ou não pôde ser validada.",
    );
  }
  return {
    state: value.state,
    verifier: value.verifier,
    uid: value.uid,
    createdAt: value.createdAt,
  };
}

function parseScopes(value: unknown, fallback: FitbitScope[] = []): FitbitScope[] {
  if (typeof value !== "string") return fallback;
  return [...new Set(value.split(/\s+/).filter((scope): scope is FitbitScope =>
    supportedScopes.includes(scope as FitbitScope),
  ))];
}

function parseFitbitTokenResponse(
  value: unknown,
  uid: string,
  previous?: StoredFitbitTokens,
): StoredFitbitTokens {
  if (
    !isRecord(value) ||
    typeof value.access_token !== "string" ||
    !value.access_token ||
    (typeof value.refresh_token !== "string" &&
      typeof previous?.refreshToken !== "string") ||
    typeof value.expires_in !== "number" ||
    !Number.isFinite(value.expires_in) ||
    value.expires_in <= 0
  ) {
    throw new WorkoutIntegrationError(
      "fitbit_token_invalid",
      502,
      "O Fitbit retornou uma resposta de autorização inválida.",
    );
  }
  return {
    uid,
    accessToken: value.access_token,
    refreshToken:
      typeof value.refresh_token === "string"
        ? value.refresh_token
        : previous?.refreshToken ?? "",
    expiresAt: Date.now() + value.expires_in * 1000,
    scopes: parseScopes(value.scope, previous?.scopes ?? []),
  };
}

async function postFitbitToken(
  body: URLSearchParams,
  config: FitbitConfig,
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch("https://api.fitbit.com/oauth2/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(
          `${config.clientId}:${config.clientSecret}`,
        ).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body,
      cache: "no-store",
    });
  } catch {
    throw new WorkoutIntegrationError(
      "fitbit_unavailable",
      503,
      "Não foi possível conectar aos serviços Fitbit. Tente novamente.",
    );
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new WorkoutIntegrationError(
      "fitbit_authorization_failed",
      response.status === 429 ? 429 : 502,
      "O Fitbit não autorizou a solicitação. Revise a configuração e tente conectar novamente.",
    );
  }
  return payload;
}

export async function exchangeFitbitAuthorizationCode(
  code: string,
  verifier: string,
  uid: string,
): Promise<StoredFitbitTokens> {
  if (!code || code.length > 2048) {
    throw new WorkoutIntegrationError(
      "fitbit_code_invalid",
      400,
      "O código de autorização Fitbit é inválido.",
    );
  }
  const config = getFitbitConfig();
  const body = new URLSearchParams({
    client_id: config.clientId,
    code,
    code_verifier: verifier,
    grant_type: "authorization_code",
    redirect_uri: config.redirectUri,
  });
  const response = await postFitbitToken(body, config);
  return parseFitbitTokenResponse(response, uid);
}

export function encodeFitbitTokenCookie(tokens: StoredFitbitTokens): string {
  const encoded = encryptCookiePayload(tokens);
  if (encoded.length > 3_800) {
    throw new WorkoutIntegrationError(
      "fitbit_cookie_too_large",
      500,
      "A sessão Fitbit não pôde ser armazenada com segurança.",
    );
  }
  return encoded;
}

export function decodeFitbitTokenCookie(
  cookieValue: string | undefined,
): StoredFitbitTokens | null {
  if (!cookieValue) return null;
  const value = decryptCookiePayload(cookieValue);
  if (
    !isRecord(value) ||
    typeof value.uid !== "string" ||
    typeof value.accessToken !== "string" ||
    typeof value.refreshToken !== "string" ||
    typeof value.expiresAt !== "number" ||
    !Array.isArray(value.scopes) ||
    !value.scopes.every(
      (scope) => typeof scope === "string" && supportedScopes.includes(scope as FitbitScope),
    )
  ) {
    throw new WorkoutIntegrationError(
      "fitbit_session_invalid",
      401,
      "A sessão Fitbit é inválida. Conecte sua conta novamente.",
    );
  }
  return {
    uid: value.uid,
    accessToken: value.accessToken,
    refreshToken: value.refreshToken,
    expiresAt: value.expiresAt,
    scopes: value.scopes as FitbitScope[],
  };
}

async function refreshFitbitTokens(
  previous: StoredFitbitTokens,
): Promise<StoredFitbitTokens> {
  const config = getFitbitConfig();
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: previous.refreshToken,
  });

  try {
    const response = await postFitbitToken(body, config);
    return parseFitbitTokenResponse(response, previous.uid, previous);
  } catch (error) {
    if (
      error instanceof WorkoutIntegrationError &&
      error.code === "fitbit_authorization_failed"
    ) {
      throw new WorkoutIntegrationError(
        "fitbit_reauthentication_required",
        401,
        "A conexão Fitbit expirou. Conecte sua conta Fitbit novamente.",
      );
    }
    throw error;
  }
}

async function fetchFitbitJson(
  endpoint: string,
  accessToken: string,
): Promise<Record<string, unknown>> {
  let response: Response;
  try {
    response = await fetch(`https://api.fitbit.com${endpoint}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
  } catch {
    throw new WorkoutIntegrationError(
      "fitbit_unavailable",
      503,
      "Não foi possível carregar os dados Fitbit. Tente novamente.",
    );
  }

  if (response.status === 401) {
    throw new WorkoutIntegrationError(
      "fitbit_access_expired",
      401,
      "A autorização Fitbit expirou.",
    );
  }
  if (response.status === 403) {
    throw new WorkoutIntegrationError(
      "fitbit_scope_denied",
      403,
      "O Fitbit não autorizou o acesso a um dos tipos de dados.",
    );
  }
  if (response.status === 429) {
    throw new WorkoutIntegrationError(
      "fitbit_rate_limited",
      429,
      "O Fitbit recebeu muitas solicitações. Aguarde e tente novamente.",
    );
  }
  if (!response.ok) {
    throw new WorkoutIntegrationError(
      "fitbit_request_failed",
      502,
      "Não foi possível carregar os dados Fitbit. Tente novamente.",
    );
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!isRecord(payload)) {
    throw new WorkoutIntegrationError(
      "fitbit_response_invalid",
      502,
      "O Fitbit retornou dados em um formato inesperado.",
    );
  }
  return payload;
}

function readNonNegativeNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : null;
}

async function requestDailyMetrics(
  tokens: StoredFitbitTokens,
  localDate: string,
): Promise<FitbitDailyMetrics> {
  const unavailableScopes = new Set<FitbitScope>();
  const activityAllowed = tokens.scopes.includes("activity");
  const sleepAllowed = tokens.scopes.includes("sleep");

  const activityPromise = activityAllowed
    ? fetchFitbitJson(
        `/1/user/-/activities/date/${localDate}.json`,
        tokens.accessToken,
      ).catch((error: unknown) => {
        if (
          error instanceof WorkoutIntegrationError &&
          error.code === "fitbit_scope_denied"
        ) {
          unavailableScopes.add("activity");
          return null;
        }
        throw error;
      })
    : Promise.resolve(null);
  const sleepPromise = sleepAllowed
    ? fetchFitbitJson(
        `/1.2/user/-/sleep/date/${localDate}.json`,
        tokens.accessToken,
      ).catch((error: unknown) => {
        if (
          error instanceof WorkoutIntegrationError &&
          error.code === "fitbit_scope_denied"
        ) {
          unavailableScopes.add("sleep");
          return null;
        }
        throw error;
      })
    : Promise.resolve(null);

  if (!activityAllowed) unavailableScopes.add("activity");
  if (!sleepAllowed) unavailableScopes.add("sleep");

  const [activity, sleep] = await Promise.all([
    activityPromise,
    sleepPromise,
  ]);
  const activitySummary =
    activity && isRecord(activity.summary) ? activity.summary : null;
  const sleepSummary =
    sleep && isRecord(sleep.summary) ? sleep.summary : null;

  return {
    localDate,
    steps: activitySummary
      ? readNonNegativeNumber(activitySummary.steps)
      : null,
    caloriesBurnedKcal: activitySummary
      ? readNonNegativeNumber(activitySummary.caloriesOut)
      : null,
    sleepMinutes: sleepSummary
      ? readNonNegativeNumber(sleepSummary.totalMinutesAsleep)
      : null,
    unavailableScopes: [...unavailableScopes],
  };
}

export async function getFitbitDailyMetrics(
  originalTokens: StoredFitbitTokens,
  localDate: string,
): Promise<{ metrics: FitbitDailyMetrics; tokens: StoredFitbitTokens }> {
  let tokens =
    originalTokens.expiresAt <=
    Date.now() + fitbitAccessTokenLifetimeBufferMs
      ? await refreshFitbitTokens(originalTokens)
      : originalTokens;

  try {
    return {
      metrics: await requestDailyMetrics(tokens, localDate),
      tokens,
    };
  } catch (error) {
    if (
      !(error instanceof WorkoutIntegrationError) ||
      error.code !== "fitbit_access_expired"
    ) {
      throw error;
    }
    tokens = await refreshFitbitTokens(tokens);
    return {
      metrics: await requestDailyMetrics(tokens, localDate),
      tokens,
    };
  }
}

export const FITBIT_TOKEN_COOKIE_MAX_AGE = fitbitCookieLifetimeSeconds;

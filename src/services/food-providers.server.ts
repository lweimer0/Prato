import "server-only";

import type {
  FoodProduct,
  FoodSearchResponse,
} from "@/types/food-log";

type CacheEntry = {
  expiresAt: number;
  value: FoodProduct[];
};

type RateWindow = {
  count: number;
  resetsAt: number;
};

const providerCache = new Map<string, CacheEntry>();
const rateWindows = new Map<string, RateWindow>();
const CACHE_LIMIT = 500;
const OPEN_FOOD_FACTS_LIMIT = 15;
const RATE_WINDOW_MS = 60_000;

function getCached(key: string): FoodProduct[] | null {
  const entry = providerCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    providerCache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(key: string, value: FoodProduct[], ttlMs: number) {
  if (providerCache.size >= CACHE_LIMIT) {
    const oldestKey = providerCache.keys().next().value;
    if (oldestKey) providerCache.delete(oldestKey);
  }
  providerCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function consumeRateLimit(
  key: string,
  limit: number,
  windowMs = RATE_WINDOW_MS,
): number | null {
  const now = Date.now();
  if (rateWindows.size > 1000) {
    for (const [windowKey, window] of rateWindows) {
      if (window.resetsAt <= now) rateWindows.delete(windowKey);
    }
  }
  const current = rateWindows.get(key);
  if (!current || current.resetsAt <= now) {
    rateWindows.set(key, { count: 1, resetsAt: now + windowMs });
    return null;
  }
  if (current.count >= limit) {
    return Math.max(1, Math.ceil((current.resetsAt - now) / 1000));
  }
  current.count += 1;
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export type VerifiedFirebaseAccount = {
  uid: string;
  customAttributes: Record<string, unknown>;
};

export async function verifyFirebaseAccount(
  token: string,
): Promise<VerifiedFirebaseAccount | null> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!apiKey) {
    throw new Error("A autenticação Firebase não está configurada no servidor.");
  }
  if (token.length < 20 || token.length > 10_000) return null;

  let response: Response;
  try {
    response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: token }),
        cache: "no-store",
      },
    );
  } catch {
    throw new Error("Não foi possível validar sua sessão. Tente novamente.");
  }

  if (!response.ok) return null;
  try {
    const body: unknown = await response.json();
    const account =
      isRecord(body) && Array.isArray(body.users) ? body.users[0] : null;
    if (
      !isRecord(account) ||
      typeof account.localId !== "string" ||
      account.disabled === true
    ) {
      return null;
    }

    let customAttributes: Record<string, unknown> = {};
    if (typeof account.customAttributes === "string") {
      try {
        const claims: unknown = JSON.parse(account.customAttributes);
        if (isRecord(claims)) customAttributes = claims;
      } catch {
        return null;
      }
    }
    return { uid: account.localId, customAttributes };
  } catch {
    throw new Error("Não foi possível validar sua sessão. Tente novamente.");
  }
}

export async function verifyFirebaseIdToken(token: string): Promise<string | null> {
  const account = await verifyFirebaseAccount(token);
  return account?.uid ?? null;
}

function numericValue(value: unknown): number | undefined {
  if (
    (typeof value !== "number" && typeof value !== "string") ||
    (typeof value === "string" && value.trim() === "")
  ) {
    return undefined;
  }
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function mapOpenFoodFactsProduct(product: Record<string, unknown>): FoodProduct | null {
  const id = typeof product.code === "string" ? product.code : "";
  const name =
    typeof product.product_name === "string" ? product.product_name.trim() : "";
  if (!id || !name) return null;

  const nutrients =
    typeof product.nutriments === "object" && product.nutriments !== null
      ? (product.nutriments as Record<string, unknown>)
      : {};
  const brand = typeof product.brands === "string" ? product.brands : undefined;
  const imageUrl =
    typeof product.image_front_url === "string" &&
    /^https:\/\/images\.openfoodfacts\.org\/images\/products\//.test(
      product.image_front_url,
    )
      ? product.image_front_url
      : undefined;
  const sodiumGrams = numericValue(nutrients.sodium_100g);

  return {
    id: `off:${id}`,
    name,
    brand,
    barcode: id,
    source: "open-food-facts",
    imageUrl,
    servingDescription:
      typeof product.quantity === "string" ? product.quantity : undefined,
    nutritionPer100g: {
      calories:
        numericValue(nutrients["energy-kcal_100g"]) ??
        numericValue(nutrients["energy-kcal"]),
      proteinGrams: numericValue(nutrients.proteins_100g),
      carbohydrateGrams: numericValue(nutrients.carbohydrates_100g),
      fatGrams: numericValue(nutrients.fat_100g),
      fiberGrams: numericValue(nutrients.fiber_100g),
      sodiumMg:
        sodiumGrams === undefined ? undefined : sodiumGrams * 1000,
      potassiumMg: numericValue(nutrients.potassium_100g),
      calciumMg: numericValue(nutrients.calcium_100g),
      ironMg: numericValue(nutrients.iron_100g),
      vitaminCMg: numericValue(nutrients["vitamin-c_100g"]),
    },
  };
}

async function searchOpenFoodFacts(
  query: string,
  barcode?: string,
): Promise<FoodProduct[]> {
  const cacheKey = `off:${barcode ? `barcode:${barcode}` : query.toLowerCase()}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const waitSeconds = consumeRateLimit("open-food-facts", OPEN_FOOD_FACTS_LIMIT);
  if (waitSeconds !== null) {
    throw new Error(
      `Limite de consultas do catálogo atingido. Tente novamente em ${waitSeconds}s.`,
    );
  }

  const endpoint = barcode
    ? `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=code,product_name,brands,nutriments,quantity,image_front_url`
    : `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=20&fields=code,product_name,brands,nutriments,quantity,image_front_url`;
  let response: Response;
  try {
    response = await fetch(endpoint, {
      headers: { "User-Agent": "Prato/1.0 (food logging)" },
      cache: "no-store",
    });
  } catch {
    throw new Error("O catálogo Open Food Facts está temporariamente indisponível.");
  }
  if (!response.ok) {
    throw new Error("O catálogo Open Food Facts está temporariamente indisponível.");
  }

  let body: {
    product?: Record<string, unknown>;
    products?: Array<Record<string, unknown>>;
  };
  try {
    body = (await response.json()) as {
      product?: Record<string, unknown>;
      products?: Array<Record<string, unknown>>;
    };
  } catch {
    throw new Error("O catálogo Open Food Facts retornou uma resposta inválida.");
  }
  const products = barcode
    ? isRecord(body.product)
      ? [body.product]
      : []
    : Array.isArray(body.products)
      ? body.products.filter(isRecord)
      : [];
  const mapped = products
    .map(mapOpenFoodFactsProduct)
    .filter((product): product is FoodProduct => product !== null);
  setCached(cacheKey, mapped, 10 * 60_000);
  return mapped;
}

type UsdaFood = {
  fdcId: number;
  description: string;
  brandName?: string;
  foodNutrients?: Array<{
    nutrientId?: number;
    value?: number;
  }>;
};

function mapUsdaFood(food: UsdaFood): FoodProduct {
  const nutrientValue = (id: number) => {
    const nutrients = Array.isArray(food.foodNutrients)
      ? food.foodNutrients
      : [];
    const nutrient = nutrients.find(
      (candidate) =>
        isRecord(candidate) && candidate.nutrientId === id,
    );
    return numericValue(nutrient?.value);
  };

  return {
    id: `usda:${food.fdcId}`,
    name: food.description,
    brand: food.brandName,
    source: "usda",
    nutritionPer100g: {
      calories: nutrientValue(1008),
      proteinGrams: nutrientValue(1003),
      carbohydrateGrams: nutrientValue(1005),
      fatGrams: nutrientValue(1004),
      fiberGrams: nutrientValue(1079),
      sodiumMg: nutrientValue(1093),
      potassiumMg: nutrientValue(1092),
      calciumMg: nutrientValue(1087),
      ironMg: nutrientValue(1089),
      vitaminCMg: nutrientValue(1162),
    },
  };
}

async function searchUsda(query: string): Promise<FoodProduct[]> {
  const apiKey = process.env.USDA_API_KEY;
  if (!apiKey) {
    throw new Error("A busca USDA não está configurada. Defina USDA_API_KEY.");
  }

  const cacheKey = `usda:${query.toLowerCase()}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  let response: Response;
  try {
    response = await fetch(
      `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, pageSize: 20 }),
        cache: "no-store",
      },
    );
  } catch {
    throw new Error("A busca USDA está temporariamente indisponível.");
  }
  if (!response.ok) {
    throw new Error("A busca USDA está temporariamente indisponível.");
  }

  let body: { foods?: UsdaFood[] };
  try {
    body = (await response.json()) as { foods?: UsdaFood[] };
  } catch {
    throw new Error("A busca USDA retornou uma resposta inválida.");
  }
  const mapped = (Array.isArray(body.foods) ? body.foods : [])
    .filter(
      (food): food is UsdaFood =>
        isRecord(food) &&
        typeof food.fdcId === "number" &&
        Number.isFinite(food.fdcId) &&
        typeof food.description === "string" &&
        food.description.length > 0,
    )
    .map(mapUsdaFood);
  setCached(cacheKey, mapped, 60 * 60_000);
  return mapped;
}

export async function searchFoodProviders(options: {
  query: string;
  barcode?: string;
  source: "all" | "open-food-facts" | "usda";
}): Promise<FoodSearchResponse> {
  const items: FoodProduct[] = [];
  const warnings: string[] = [];
  const providers =
    options.source === "all"
      ? (["open-food-facts", "usda"] as const)
      : ([options.source] as const);

  const results = await Promise.all(
    providers.map(async (provider) => {
      try {
        return {
          provider,
          items:
            provider === "open-food-facts"
              ? await searchOpenFoodFacts(options.query, options.barcode)
              : await searchUsda(options.query),
        };
      } catch (error) {
        return {
          provider,
          error:
            error instanceof Error
              ? error.message
              : "Não foi possível consultar este catálogo.",
        };
      }
    }),
  );

  for (const result of results) {
    if (result.error !== undefined) {
      warnings.push(result.error);
    } else {
      items.push(...(result.items ?? []));
    }
  }

  return { items, warnings };
}

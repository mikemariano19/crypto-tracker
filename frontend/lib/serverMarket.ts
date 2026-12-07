// Server-only: market lists fetched while a page is prerendered, so their rows
// are already in the HTML. The browser no longer waits for JS, then a round
// trip to the backend, before rows appear, which matters most on phones and
// far from the backend (Europe, Asia).
import type { CryptoPrice } from "@/hooks/useCryptoPrices";
import type { RankedCoin } from "@/types/crypto";

const BACKEND_URL = process.env.API_BACKEND_URL ?? "http://localhost:8000";

// Matches the client's 30 s polling closely enough: the client revalidates
// on mount anyway, so the HTML only has to be a recent first paint.
const REVALIDATE_SECONDS = 60;

// A sleeping free Render instance can take a minute to wake. Builds and
// background revalidation shouldn't hang on it.
const TIMEOUT_MS = 15_000;

/** A non-empty list from the API, or throws. */
async function getList<T>(path: string): Promise<T[]> {
  const res = await fetch(`${BACKEND_URL}${path}`, {
    headers: { Accept: "application/json" },
    next: { revalidate: REVALIDATE_SECONDS },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const json = (await res.json()) as { success?: boolean; data?: unknown };

  if (!res.ok || !json.success || !Array.isArray(json.data) || json.data.length === 0) {
    throw new Error(`${path} request failed (${res.status})`);
  }

  return json.data as T[];
}

/**
 * The list a page is built around, or null when it should fall back to the
 * skeleton (backend unreachable during a build, or in development).
 */
async function getPageList<T>(path: string): Promise<T[] | null> {
  try {
    return await getList<T>(path);
  } catch (error) {
    // A failed background revalidation must throw: Next then keeps serving
    // the last good page instead of caching a skeleton for a minute. A build
    // must not fail just because the backend is asleep, and development
    // shouldn't need the backend running to show the page.
    const isBuild = process.env.NEXT_PHASE === "phase-production-build";
    if (isBuild || process.env.NODE_ENV !== "production") {
      console.warn(`Prerendering without ${path}:`, error);
      return null;
    }
    throw error;
  }
}

/** A list for a side card: missing it never fails the page. */
async function getOptionalList<T>(path: string): Promise<T[] | null> {
  try {
    return await getList<T>(path);
  } catch (error) {
    console.warn(`Prerendering without ${path}:`, error);
    return null;
  }
}

/** Page 1 of the market table. */
export function getTopCoins(): Promise<CryptoPrice[] | null> {
  return getPageList<CryptoPrice>("/api/coin");
}

export function getTrending({ optional = false } = {}): Promise<RankedCoin[] | null> {
  return optional ? getOptionalList<RankedCoin>("/api/trending") : getPageList<RankedCoin>("/api/trending");
}

export function getTopGainers({ optional = false } = {}): Promise<RankedCoin[] | null> {
  return optional ? getOptionalList<RankedCoin>("/api/top-gainers") : getPageList<RankedCoin>("/api/top-gainers");
}

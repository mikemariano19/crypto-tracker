// Server-only: the news page's default view (first page of stories, the
// sentiment header and the 7-day trend), fetched while the page is
// prerendered. Without it a phone waits for the JS to download and hydrate,
// then for a round trip to the backend, before any story appears, and a
// sleeping Render instance turns that into a minute.
import type { GlobalSentimentSnapshot, NewsPage, SentimentTrendPoint } from "@/types/news";

const BACKEND_URL = process.env.API_BACKEND_URL ?? "http://localhost:8000";

// News arrives in batches; the client revalidates on mount anyway, so the
// HTML only has to be a recent first paint.
// Keep in step with `revalidate` in app/news/page.tsx.
const NEWS_REVALIDATE_SECONDS = 120;

// Builds and background revalidation shouldn't hang on a sleeping backend.
const TIMEOUT_MS = 15_000;

// Must match NewsPage's default filters (newsQuery leaves out nulls) and its
// trend length, or the client asks for different keys and ignores this data.
const DEFAULT_NEWS_QUERY = "range=3d&sort=latest";
const DEFAULT_TREND_DAYS = 7;

export interface InitialNews {
  feed: NewsPage | null;
  global: GlobalSentimentSnapshot | null;
  trend: SentimentTrendPoint[] | null;
}

async function getData<T>(path: string): Promise<T> {
  const res = await fetch(`${BACKEND_URL}${path}`, {
    headers: { Accept: "application/json" },
    next: { revalidate: NEWS_REVALIDATE_SECONDS },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const json = (await res.json()) as { success?: boolean; data?: T };

  if (!res.ok || !json.success || json.data === undefined) {
    throw new Error(`${path} request failed (${res.status})`);
  }

  return json.data;
}

export async function getInitialNews(): Promise<InitialNews> {
  const [feed, global, trend] = await Promise.allSettled([
    getData<NewsPage>(`/api/news?${DEFAULT_NEWS_QUERY}`),
    getData<GlobalSentimentSnapshot>("/api/news/sentiment/global"),
    getData<SentimentTrendPoint[]>(`/api/news/sentiment/trend?days=${DEFAULT_TREND_DAYS}`),
  ]);

  if (feed.status === "rejected") {
    // A failed background revalidation must throw: Next then keeps serving
    // the last good page instead of caching skeletons. A build must not fail
    // just because the backend is asleep, and development shouldn't need the
    // backend running to show the page.
    const isBuild = process.env.NEXT_PHASE === "phase-production-build";
    if (isBuild || process.env.NODE_ENV !== "production") {
      console.warn("Prerendering the news page without data:", feed.reason);
      return { feed: null, global: null, trend: null };
    }
    throw feed.reason;
  }

  return {
    // An empty feed means the server just started a news fetch; leave that
    // to the client, which polls until the stories arrive.
    feed: feed.value.items.length > 0 ? feed.value : null,
    global: global.status === "fulfilled" ? global.value : null,
    trend: trend.status === "fulfilled" && trend.value.length > 0 ? trend.value : null,
  };
}

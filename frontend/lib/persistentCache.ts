import type { Cache, State } from 'swr';

const STORAGE_KEY = 'crypto-tracker:swr-cache:v1';

// Old data beats an empty page: it shows only until the hook's own fetch
// lands, and the server's copy replaces it first where a page has one
// (useServerFallback). Past a week it's too out of date to show at all.
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

// useSWRInfinite keeps its list of pages under this prefix.
const INFINITE_PREFIX = '$inf$';

const SAVE_DELAY_MS = 1000;

export type PersistedEntry = {
  data: unknown;
  savedAt: number;
};

export type PersistentCache = Cache & {
  isRestored: (key: string) => boolean;
};

export function loadPersistedEntries(): Record<string, PersistedEntry> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};

    const parsed: Record<string, PersistedEntry> = JSON.parse(raw);
    const now = Date.now();

    return Object.fromEntries(
      Object.entries(parsed).filter(
        ([, entry]) =>
          entry?.data !== undefined &&
          typeof entry.savedAt === 'number' &&
          now - entry.savedAt < MAX_AGE_MS
      )
    );
  } catch {
    return {};
  }
}

/**
 * SWR cache provider that mirrors fetched data into localStorage, so a page
 * refresh can show the last known data instantly while SWR revalidates.
 */
export function createPersistentCache() {
  const map = new Map<string, State>();
  // When each key's data was last received (not when it was last written).
  const savedAt = new Map<string, number>();
  const restored = new Map<string, PersistedEntry>();
  let saveTimer: ReturnType<typeof setTimeout> | undefined;

  const save = () => {
    const out: Record<string, PersistedEntry> = {};

    map.forEach((state, key) => {
      const isInfinite = key.startsWith(INFINITE_PREFIX);

      // Other keys starting with "$" are SWR internals or app state that must
      // not outlive the tab ($push:state). An infinite list (the news feed)
      // is what its hook shows, so without it the feed would start empty.
      // Charts are ~25KB per coin and range, too big for localStorage's quota;
      // search results are throwaway, one entry per keystroke.
      if (
        (key.startsWith('$') && !isInfinite) ||
        key.includes('/chart') ||
        key.includes('/api/search') ||
        // Analyses have their own expiry, and the server holds the shared copy.
        key.includes('/api/insight') ||
        // Wallet prices keep their own fallback copy (useCoinPrices).
        key.includes('/api/prices') ||
        state?.data === undefined
      ) return;
      // Only an infinite list's first page: "Load more" pages are fetched
      // again on demand, and their cursors go stale anyway.
      const data = isInfinite && Array.isArray(state.data) ? state.data.slice(0, 1) : state.data;
      out[key] = { data, savedAt: savedAt.get(key) ?? Date.now() };
    });

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(out));
    } catch {
      // Storage full or disabled: persistence is best-effort.
    }
  };

  const cache: PersistentCache = {
    // The key still holds the copy restored from localStorage: nothing has
    // been fetched or set for it in this tab yet.
    isRestored: (key) => {
      const data = map.get(key)?.data;
      return data !== undefined && restored.get(key)?.data === data;
    },
    keys: () => map.keys(),
    get: (key) => map.get(key),
    delete: (key) => {
      map.delete(key);
      savedAt.delete(key);
    },
    set: (key, value) => {
      const prev = map.get(key);
      const fetched =
        prev?.isValidating === true &&
        value.isValidating === false &&
        value.error === undefined;

      // A fetch that returns the same data leaves SWR holding the restored
      // object, so isRestored has to forget the key rather than compare data.
      if (fetched) restored.delete(key);

      if (value.data !== undefined) {
        const entry = restored.get(key);

        if (fetched) {
          savedAt.set(key, Date.now());
        } else if (value.data !== prev?.data) {
          // Restored data keeps its original age; anything else is new.
          savedAt.set(
            key,
            entry && entry.data === value.data ? entry.savedAt : Date.now()
          );
        }
      }

      map.set(key, value);
      clearTimeout(saveTimer);
      saveTimer = setTimeout(save, SAVE_DELAY_MS);
    },
  };

  const markRestored = (key: string, entry: PersistedEntry) => {
    restored.set(key, entry);
  };

  return { cache, markRestored };
}

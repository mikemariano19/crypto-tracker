import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { State } from 'swr';
import { createPersistentCache, loadPersistedEntries } from '@/lib/persistentCache';

const STORAGE_KEY = 'crypto-tracker:swr-cache:v1';
const DAY_MS = 24 * 60 * 60 * 1000;

let store: Map<string, string>;

beforeEach(() => {
  store = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  });
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function saved(): Record<string, { data: unknown }> {
  vi.advanceTimersByTime(1500);
  return JSON.parse(store.get(STORAGE_KEY) ?? '{}');
}

function persist(entries: Record<string, { data: unknown; savedAt: number }>) {
  store.set(STORAGE_KEY, JSON.stringify(entries));
}

describe('loading saved data', () => {
  it('keeps data up to a week old, so a returning visitor never sees an empty page', () => {
    const now = Date.now();
    persist({
      '/api/coin': { data: [1], savedAt: now - 6 * DAY_MS },
      '/api/trending': { data: [2], savedAt: now - 8 * DAY_MS },
    });

    expect(Object.keys(loadPersistedEntries())).toEqual(['/api/coin']);
  });
});

describe('saving', () => {
  it('saves only the first page of an infinite list', () => {
    const { cache } = createPersistentCache();
    cache.set('$inf$/api/news?range=3d', { data: [{ page: 1 }, { page: 2 }] } as State);

    expect(saved()['$inf$/api/news?range=3d'].data).toEqual([{ page: 1 }]);
  });

  it('still skips other "$" keys and charts', () => {
    const { cache } = createPersistentCache();
    cache.set('$push:state', { data: { on: true } } as State);
    cache.set('$sub$/x', { data: 1 } as State);
    cache.set('/api/coins/btc/chart?days=7', { data: [1] } as State);
    cache.set('/api/coin', { data: [1] } as State);

    expect(Object.keys(saved())).toEqual(['/api/coin']);
  });
});

describe('isRestored', () => {
  it('is true only while the key holds the restored copy', () => {
    const { cache, markRestored } = createPersistentCache();
    const restored = [{ id: 'old' }];

    expect(cache.isRestored('/api/coin')).toBe(false);

    markRestored('/api/coin', { data: restored, savedAt: Date.now() - DAY_MS });
    cache.set('/api/coin', { data: restored } as State);
    expect(cache.isRestored('/api/coin')).toBe(true);

    cache.set('/api/coin', { data: [{ id: 'fresh' }] } as State);
    expect(cache.isRestored('/api/coin')).toBe(false);
  });

  it('is false after a fetch that returned the same data', () => {
    const { cache, markRestored } = createPersistentCache();
    const restored = [{ id: 'same' }];

    markRestored('/api/coin', { data: restored, savedAt: Date.now() - DAY_MS });
    cache.set('/api/coin', { data: restored } as State);

    // SWR keeps the old object when the answer is equal, flipping only isValidating.
    cache.set('/api/coin', { data: restored, isValidating: true } as State);
    cache.set('/api/coin', { data: restored, isValidating: false } as State);

    expect(cache.isRestored('/api/coin')).toBe(false);
  });
});

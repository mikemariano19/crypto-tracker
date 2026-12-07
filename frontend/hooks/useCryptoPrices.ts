import useSWR, { useSWRConfig } from 'swr';
import type { PersistentCache } from '@/lib/persistentCache';
import { useEffect } from 'react';
import { listen } from '@/lib/echo';
import { apiUrl, fetchApi } from '@/lib/api';
import { useServerFallback } from '@/hooks/useServerFallback';



export type CryptoPrice = {
    id: string;
    name: string;
    symbol: string;
    image: string;
    market_cap_rank: number | null;
    current_price: number;
    market_cap: number;
    total_volume: number;
    price_change_percentage_1h_in_currency: number | null;
    price_change_percentage_24h: number | null;
    price_change_percentage_7d_in_currency: number | null;
    // Optional: rows cached before the API sent these lack them.
    price_change_24h?: number | null;
    high_24h?: number | null;
    low_24h?: number | null;
    last_updated?: string | null;
};

// Must match MarketData::COINS_PER_PAGE / MAX_COIN_PAGES on the backend.
export const COINS_PER_PAGE = 50;
export const MAX_COIN_PAGES = 20;

// Page 1 keeps the plain URL so the table, the top bar's BTC/ETH prices and
// the persisted cache all share one entry.
export function coinsPageKey(page: number) {
    return page === 1 ? apiUrl('/api/coin') : apiUrl(`/api/coin?page=${page}`);
}

/**
 * Page 1 of the market table, for lists that show its prices so they match
 * the top bar. Only once it has been fetched in this tab: a copy restored
 * from an earlier visit can be days old, older than the list it would
 * overwrite. Read-only: useCryptoPrices would also leave the live channel
 * on unmount, and the top bar already refreshes it on every page.
 */
export function useLiveTableRows(): CryptoPrice[] | undefined {
    const { cache } = useSWRConfig();
    const key = coinsPageKey(1);
    const { data } = useSWR<CryptoPrice[]>(key, fetchApi, { revalidateOnFocus: false });

    return data && !(cache as PersistentCache).isRestored?.(key) ? data : undefined;
}

/**
 * Table rows for specific coins (the Favorites view). Pass an empty list
 * to skip fetching.
 */
export function useCoinsByIds(ids: string[]) {
    // Sorted so the same favorites in any order share one cache entry.
    const key = ids.length > 0
        ? apiUrl(`/api/coin?ids=${[...ids].sort().map(encodeURIComponent).join(',')}`)
        : null;

    const { data, error, isLoading } = useSWR<CryptoPrice[]>(key, fetchApi, {
        refreshInterval: 30_000,
        revalidateOnFocus: false,
        keepPreviousData: true,
    });

    return {
        coins: data ?? [],
        isLoading,
        isError: !!error,
    };
}

/**
 * One page of the market table. `initial` is page 1 as the server rendered
 * it: shown until the first fetch lands, so the table never starts empty.
 */
export function useCryptoPrices(page = 1, initial?: CryptoPrice[]) {
    const fallbackData = page === 1 ? initial : undefined;
    useServerFallback(coinsPageKey(page), fallbackData);

    const { data, mutate, error, isLoading, isValidating } = useSWR<CryptoPrice[]>(coinsPageKey(page), fetchApi, {
        fallbackData,
        refreshInterval: 30_000,
        revalidateOnFocus: false,
        keepPreviousData: true,  // ← key: never wipe existing data on refetch
        onError: (err) => {
            console.warn('Price fetch failed, keeping previous data:', err.message);
        }
    });

    useEffect(() => {
        // Live pushes only carry the top coins.
        if (page !== 1) return;

        return listen<{ prices: CryptoPrice[] }>('crypto-prices', '.prices.updated', (event) => {
            mutate(event.prices, false); // update cache without refetch
        }, { leave: true });
    }, [mutate, page]);



    return {
        prices: data ?? [],
        changePercentage: data?.[0]?.price_change_percentage_24h ?? 0,
        // SWR counts fallback data as still loading, which would dim the table
        // as if it were changing page. With server rows there's nothing to wait for.
        isLoading: isLoading && fallbackData === undefined,
        isValidating,
        isError: !!error,
        isStale: false,
    }
}

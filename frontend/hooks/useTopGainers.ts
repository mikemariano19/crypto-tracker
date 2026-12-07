import useSWR from 'swr';
import { useEffect, useMemo } from 'react';
import { listen } from '@/lib/echo';
import { apiUrl, fetchApi } from '@/lib/api';
import { useServerFallback } from '@/hooks/useServerFallback';
import { useLiveTableRows } from '@/hooks/useCryptoPrices';
import { byGainDesc, withTablePrices } from '@/lib/tablePrices';
import type { RankedCoin } from '@/types/crypto';

// The home card and the /top-gainers page share this key, so opening the
// full list is instant once the card has loaded.
const TOP_GAINERS_KEY = apiUrl('/api/top-gainers');

/**
 * `initial` is the list as the server rendered it, shown until the first
 * fetch lands so the list never starts empty.
 */
export function useTopGainers(initial?: RankedCoin[] | null) {
  const fallbackData = initial ?? undefined;
  useServerFallback(TOP_GAINERS_KEY, fallbackData);

  const { data, error, isLoading, isValidating, mutate } = useSWR<RankedCoin[]>(
    TOP_GAINERS_KEY,
    fetchApi,
    {
      fallbackData,
      refreshInterval: 30_000,
      revalidateOnFocus: false,
      keepPreviousData: true,
      onError: (err: Error) => {
        console.warn('Top gainers fetch failed:', err.message);
      },
    }
  );

  // One source for live prices: the same request as the top bar's. Re-sorted
  // because the list is ordered by the 24h change it may have just updated.
  const table = useLiveTableRows();
  const coins = useMemo(() => byGainDesc(withTablePrices(data ?? [], table ?? [])), [data, table]);

  useEffect(
    () => listen<{ stats: RankedCoin[] }>('top-gainers', '.top-gainers.updated', (event) => {
      mutate(event.stats, false); // update cache without refetch
    }),
    [mutate],
  );

  return {
    coins,
    // SWR counts fallback data as still loading.
    isLoading: isLoading && fallbackData === undefined,
    isValidating,
    isError: !!error,
    mutate,
  };
}

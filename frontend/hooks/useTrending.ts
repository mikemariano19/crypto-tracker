import useSWR from 'swr';
import { useEffect, useMemo } from 'react';
import { listen } from '@/lib/echo';
import { apiUrl, fetchApi } from '@/lib/api';
import { withTablePrices } from '@/lib/tablePrices';
import { coinsPageKey, type CryptoPrice } from '@/hooks/useCryptoPrices';
import type { RankedCoin } from '@/types/crypto';

// Shared by the home card and the /trending page.
const TRENDING_KEY = apiUrl('/api/trending');

export function useTrendingCoins() {
  const { data, error, isLoading, isValidating, mutate } = useSWR<RankedCoin[]>(
    TRENDING_KEY,
    fetchApi,
    {
      refreshInterval: 30_000,
      revalidateOnFocus: false,
      keepPreviousData: true,
      onError: (err: Error) => {
        console.warn('Trending coins fetch failed:', err.message);
      },
    }
  );

  // The top bar already loads and refreshes this on every page. Only read it
  // here: useCryptoPrices would also leave the live channel on unmount.
  const { data: table } = useSWR<CryptoPrice[]>(coinsPageKey(1), fetchApi, { revalidateOnFocus: false });
  const coins = useMemo(() => withTablePrices(data ?? [], table ?? []), [data, table]);

  useEffect(
    () => listen<{ stats: RankedCoin[] }>('trending-coins', '.trending-coins.updated', (event) => {
      mutate(event.stats, false); // update cache without refetch
    }),
    [mutate],
  );

  return {
    coins,
    isLoading,
    isValidating,
    isError: !!error,
    mutate,
  };
}

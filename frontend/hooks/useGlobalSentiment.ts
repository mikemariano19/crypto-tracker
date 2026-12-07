import { useCallback } from 'react';
import useSWR from 'swr';
import { apiUrl, fetchApi } from '@/lib/api';
import { useServerFallback } from '@/hooks/useServerFallback';
import type { GlobalSentimentSnapshot } from '@/types/news';

export const GLOBAL_SENTIMENT_KEY = apiUrl('/api/news/sentiment/global');

export function useGlobalSentiment(initial?: GlobalSentimentSnapshot | null) {
  const fallbackData = initial ?? undefined;
  useServerFallback(GLOBAL_SENTIMENT_KEY, fallbackData);

  const { data, error, isLoading, isValidating, mutate } = useSWR<GlobalSentimentSnapshot>(
    GLOBAL_SENTIMENT_KEY,
    fetchApi,
    {
      fallbackData,
      // Fallback only: new batches arrive through the Echo event.
      refreshInterval: 15 * 60_000,
      revalidateOnFocus: false,
      keepPreviousData: true,
      onError: (err: Error) => {
        console.warn('Global sentiment fetch failed:', err.message);
      },
    },
  );

  const retry = useCallback(() => mutate(), [mutate]);

  return {
    snapshot: data ?? null,
    isLoading: isLoading && fallbackData === undefined,
    isValidating,
    isError: !!error,
    retry,
  };
}

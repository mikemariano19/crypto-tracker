import useSWR from 'swr';
import { apiUrl, fetchApi } from '@/lib/api';
import { useServerFallback } from '@/hooks/useServerFallback';
import type { SentimentTrendPoint } from '@/types/news';

export function sentimentTrendKey(days: number) {
  return apiUrl(`/api/news/sentiment/trend?days=${days}`);
}

export function useSentimentTrend(days = 7, initial?: SentimentTrendPoint[] | null) {
  const fallbackData = initial ?? undefined;
  useServerFallback(sentimentTrendKey(days), fallbackData);

  const { data, error, isLoading } = useSWR<SentimentTrendPoint[]>(sentimentTrendKey(days), fetchApi, {
    fallbackData,
    refreshInterval: 15 * 60_000,
    revalidateOnFocus: false,
    keepPreviousData: true,
    onError: (err: Error) => {
      console.warn('Sentiment trend fetch failed:', err.message);
    },
  });

  return {
    points: data ?? [],
    isLoading: isLoading && fallbackData === undefined,
    isError: !!error,
  };
}

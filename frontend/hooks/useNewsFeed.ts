import { useEffect } from 'react';
import useSWRInfinite, { unstable_serialize } from 'swr/infinite';
import { apiUrl, fetchApi } from '@/lib/api';
import { useServerFallback } from '@/hooks/useServerFallback';
import type { NewsFilters, NewsPage } from '@/types/news';

const FETCHING_POLL_MS = 8_000;

export function newsQuery(filters: NewsFilters, cursor: string | null = null): string {
  const params = new URLSearchParams();

  if (filters.label) params.set('label', filters.label);
  if (filters.asset) params.set('asset', filters.asset);
  if (filters.impact) params.set('impact', filters.impact);
  params.set('range', filters.range);
  params.set('sort', filters.sort);
  if (cursor) params.set('cursor', cursor);

  return params.toString();
}

/**
 * `initial` is the default view's first page as the server rendered it:
 * shown until the first fetch lands, so the feed doesn't start as a skeleton.
 */
export function useNewsFeed(filters: NewsFilters, initial?: NewsPage | null) {
  const fallbackData = initial ? [initial] : undefined;

  const getKey = (index: number, previous: NewsPage | null) => {
    if (index > 0 && !previous?.nextCursor) return null;
    return apiUrl(`/api/news?${newsQuery(filters, index === 0 ? null : previous?.nextCursor)}`);
  };

  useServerFallback(unstable_serialize(getKey), fallbackData);

  const { data, error, isLoading, isValidating, size, setSize, mutate } = useSWRInfinite<NewsPage>(
    getKey,
    fetchApi,
    {
      fallbackData,
      refreshInterval: 15 * 60_000,
      revalidateOnFocus: false,
      revalidateFirstPage: false,
      // Pages are restored from localStorage, and without this a saved empty
      // page would never ask the server again.
      revalidateOnMount: true,
      keepPreviousData: true,
      onError: (err: Error) => {
        console.warn('News feed fetch failed:', err.message);
      },
    },
  );

  const pages = data ?? [];
  const stories = pages.flatMap((page) => page.items);
  const hasMore = pages.at(-1)?.nextCursor != null;
  const isLoadingMore = isValidating && size > pages.length;
  const isFetching = stories.length === 0 && pages[0]?.fetching === true;

  // revalidateFirstPage is off, so refreshInterval can't pick up the first
  // stories; only a bare mutate() refetches the page.
  useEffect(() => {
    if (!isFetching) return;

    const timer = setInterval(() => mutate(), FETCHING_POLL_MS);
    return () => clearInterval(timer);
  }, [isFetching, mutate]);

  return {
    stories,
    hasMore,
    // SWR counts fallback data as still loading.
    isLoading: isLoading && fallbackData === undefined,
    isLoadingMore,
    isFetching,
    isValidating,
    isError: !!error,
    loadMore: () => setSize(size + 1),
    // Back to the first page with fresh data (used by "N new stories").
    reload: async () => {
      await setSize(1);
      await mutate();
    },
  };
}

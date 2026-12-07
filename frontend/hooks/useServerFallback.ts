import { useLayoutEffect } from 'react';
import { useSWRConfig } from 'swr';
import type { PersistentCache } from '@/lib/persistentCache';

/**
 * Lets data the server rendered into the page win over the copy restored
 * from localStorage, which can be days old. Without this the page would
 * paint the server's numbers, then jump back to the saved ones until the
 * first fetch lands.
 *
 * Call it before the hook's useSWR: layout effects run in order, so the
 * cache is set before SWR starts its mount fetch. Setting it after would
 * make SWR throw that fetch's answer away as older than the change.
 */
export function useServerFallback(key: string | null, initial: unknown) {
  const { cache, mutate } = useSWRConfig();

  useLayoutEffect(() => {
    if (key === null || initial === undefined || initial === null) return;

    // Only replace the saved copy: data fetched in this tab is newer.
    if ((cache as PersistentCache).isRestored?.(key)) {
      mutate(key, initial, { revalidate: false });
    }
    // Once, on mount: later renders carry the same server data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

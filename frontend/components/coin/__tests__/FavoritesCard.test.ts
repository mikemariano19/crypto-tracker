import { describe, expect, it } from 'vitest';
import { topLosers } from '@/components/coin/FavoritesCard';
import type { CryptoPrice } from '@/hooks/useCryptoPrices';

const coin = (id: string, change: number | null) => ({ id, price_change_percentage_24h: change }) as CryptoPrice;

describe('topLosers', () => {
  it('puts the worst first and leaves out gains, zero and unknown changes', () => {
    const coins = [coin('a', -2), coin('b', 5), coin('c', -9), coin('d', null), coin('e', 0), coin('f', -4), coin('g', -1)];

    expect(topLosers(coins).map((c) => c.id)).toEqual(['c', 'f', 'a']);
  });
});

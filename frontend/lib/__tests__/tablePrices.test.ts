import { describe, expect, it } from 'vitest';

import { withTablePrices } from '@/lib/tablePrices';
import type { CryptoPrice } from '@/hooks/useCryptoPrices';
import type { RankedCoin } from '@/types/crypto';

const trending = [
  { id: 'small', name: 'Small', price: 2, price_change_percentage_24h: 9 },
  { id: 'bitcoin', name: 'Bitcoin', price: 53_736, price_change_percentage_24h: -1 },
] as RankedCoin[];

const table = [
  { id: 'bitcoin', current_price: 54_010, market_cap: 1e12, market_cap_rank: 1, price_change_percentage_24h: -0.5 },
] as CryptoPrice[];

describe('withTablePrices', () => {
  it('uses the table numbers and keeps the list order', () => {
    const coins = withTablePrices(trending, table);

    expect(coins.map((coin) => coin.id)).toEqual(['small', 'bitcoin']);
    expect(coins[1]).toMatchObject({ name: 'Bitcoin', price: 54_010, price_change_percentage_24h: -0.5 });
  });

  it('leaves coins the table lacks alone', () => {
    expect(withTablePrices(trending, table)[0]).toEqual(trending[0]);
    expect(withTablePrices(trending, [])).toEqual(trending);
  });

  it('keeps the list price when the table has none', () => {
    const blank = [{ ...table[0], current_price: null }] as unknown as CryptoPrice[];

    expect(withTablePrices(trending, blank)).toEqual(trending);
  });
});

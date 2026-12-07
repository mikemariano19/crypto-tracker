import { describe, expect, it } from 'vitest';

import { byGainDesc, withTablePrices, withTableQuote, withTableQuotes } from '@/lib/tablePrices';
import type { CryptoPrice } from '@/hooks/useCryptoPrices';
import type { CoinProfile, RankedCoin } from '@/types/crypto';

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

describe('withTableQuote', () => {
  const profile = {
    id: 'bitcoin',
    name: 'Bitcoin',
    price: 47_679,
    price_change_24h: 900,
    price_change_percentage_1h: 0.4,
    price_change_percentage_24h: 1.9,
    price_change_percentage_7d: 3,
    high_24h: 48_000,
    low_24h: 45_612,
    market_cap: 9.5e11,
    market_cap_rank: 1,
    total_volume: 3e10,
    ath: 126_000,
    last_updated: '2026-12-08T10:01:00Z',
  } as CoinProfile;

  const row = {
    id: 'bitcoin',
    current_price: 47_614,
    price_change_24h: 1_085,
    price_change_percentage_1h_in_currency: 0.3,
    price_change_percentage_24h: 2.33,
    price_change_percentage_7d_in_currency: 2.8,
    high_24h: 47_900,
    low_24h: 45_600,
    market_cap: 9.49e11,
    market_cap_rank: 1,
    total_volume: 2.9e10,
    last_updated: '2026-12-08T10:00:00Z',
  } as CryptoPrice;

  it('shows the same quote as the top bar and table', () => {
    const coin = withTableQuote(profile, [row]);

    expect(coin).toMatchObject({
      price: 47_614,
      price_change_percentage_24h: 2.33,
      price_change_24h: 1_085,
      high_24h: 47_900,
      low_24h: 45_600,
      last_updated: '2026-12-08T10:00:00Z',
    });
    // Fields the table doesn't carry stay the profile's.
    expect(coin.ath).toBe(126_000);
  });

  it('keeps the profile for coins outside the table', () => {
    expect(withTableQuote(profile, [{ ...row, id: 'ethereum' }])).toBe(profile);
    expect(withTableQuote(profile, undefined)).toBe(profile);
  });

  it('keeps the profile over a saved table from an earlier visit', () => {
    const old = { ...row, last_updated: '2026-12-05T10:00:00Z' };

    expect(withTableQuote(profile, [old])).toBe(profile);
  });

  it('ignores rows saved before the API sent a full quote', () => {
    const { high_24h, low_24h, last_updated, price_change_24h, ...partial } = row;
    void [high_24h, low_24h, last_updated, price_change_24h];

    expect(withTableQuote(profile, [partial as CryptoPrice])).toBe(profile);
  });
});

describe('withTableQuotes', () => {
  const row = {
    id: 'bitcoin',
    current_price: 50_000,
    price_change_percentage_24h: 2,
    last_updated: '2026-12-08T10:00:00Z',
  } as CryptoPrice;

  // PHP at 58 per USD, with the peso 0.5 points weaker on the day.
  const quote = {
    usd: 49_900,
    php: 49_900 * 58,
    usd_24h_change: 1.8,
    php_24h_change: 2.3,
    last_updated_at: Date.parse('2026-12-08T09:59:00Z') / 1000,
  };

  it('uses the table price in USD and carries it into PHP', () => {
    const { bitcoin } = withTableQuotes({ bitcoin: quote }, [row]);

    expect(bitcoin.usd).toBe(50_000);
    expect(bitcoin.usd_24h_change).toBe(2);
    expect(bitcoin.php).toBeCloseTo(50_000 * 58);
    expect(bitcoin.php_24h_change).toBeCloseTo(2.5);
  });

  it('leaves coins outside the table, and an empty table, alone', () => {
    const prices = { solana: quote };

    expect(withTableQuotes(prices, [row])).toEqual(prices);
    expect(withTableQuotes(prices, undefined)).toBe(prices);
  });

  it('keeps a quote much newer than a saved table', () => {
    const old = { ...row, last_updated: '2026-12-05T10:00:00Z' };

    expect(withTableQuotes({ bitcoin: quote }, [old]).bitcoin).toBe(quote);
  });
});

describe('byGainDesc', () => {
  it('ranks by the 24h change, missing changes last', () => {
    const coins = [
      { id: 'a', price_change_percentage_24h: 5 },
      { id: 'b', price_change_percentage_24h: null },
      { id: 'c', price_change_percentage_24h: 12 },
      { id: 'd', price_change_percentage_24h: 5 },
    ] as RankedCoin[];

    expect(byGainDesc(coins).map((coin) => coin.id)).toEqual(['c', 'a', 'd', 'b']);
  });

  it('re-ranks a gainer whose table change moved', () => {
    const gainers = [
      { id: 'small', price: 2, price_change_percentage_24h: 9 },
      { id: 'bitcoin', price: 53_736, price_change_percentage_24h: 8 },
    ] as RankedCoin[];
    const live = [{ ...table[0], price_change_percentage_24h: 11 }] as CryptoPrice[];

    expect(byGainDesc(withTablePrices(gainers, live)).map((coin) => coin.id)).toEqual(['bitcoin', 'small']);
  });
});

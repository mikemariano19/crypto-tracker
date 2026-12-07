import type { CryptoPrice } from '@/hooks/useCryptoPrices';
import type { PriceMap, PriceQuote } from '@/lib/wallet/prices';
import type { CoinProfile, RankedCoin } from '@/types/crypto';

// A table row this much older than the profile is a saved copy from an
// earlier visit, not the current quote; the profile is shown until the table
// refreshes. Within it, the table wins so the page matches the top bar.
const MAX_TABLE_LAG_MS = 5 * 60_000;

function time(iso: string | null | undefined): number | null {
  const ms = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(ms) ? ms : null;
}

/**
 * A coin's profile with the market table's live numbers, so its page shows
 * the same price as the top bar and table, from the same request, changing
 * at the same moment. Coins outside the table keep their own numbers.
 */
export function withTableQuote(coin: CoinProfile, table: CryptoPrice[] | undefined): CoinProfile {
  const row = table?.find((r) => r.id === coin.id);
  const rowTime = time(row?.last_updated);

  // Rows from before the API sent a full quote can't be checked or used whole.
  if (!row || row.current_price == null || rowTime === null || row.high_24h === undefined) return coin;

  const coinTime = time(coin.last_updated);
  if (coinTime !== null && coinTime - rowTime > MAX_TABLE_LAG_MS) return coin;

  // All or nothing: a price and a 24h range from different moments don't add up.
  return {
    ...coin,
    price: row.current_price,
    price_change_24h: row.price_change_24h ?? null,
    price_change_percentage_1h: row.price_change_percentage_1h_in_currency,
    price_change_percentage_24h: row.price_change_percentage_24h,
    price_change_percentage_7d: row.price_change_percentage_7d_in_currency,
    high_24h: row.high_24h ?? null,
    low_24h: row.low_24h ?? null,
    market_cap: row.market_cap,
    market_cap_rank: row.market_cap_rank,
    total_volume: row.total_volume,
    last_updated: row.last_updated ?? coin.last_updated,
  };
}

/**
 * Gives listed coins the market table's numbers where it has them. Lists like
 * Trending are cached separately on the server, so their own price for the
 * same coin can be a few minutes older than the one shown beside them.
 */
export function withTablePrices(coins: RankedCoin[], table: CryptoPrice[]): RankedCoin[] {
  const rows = new Map(table.map((row) => [row.id, row]));

  return coins.map((coin) => {
    const row = rows.get(coin.id);

    // All or nothing: a price and a 24h change from different moments don't add up.
    if (!row || row.current_price == null) return coin;

    return {
      ...coin,
      price: row.current_price,
      market_cap: row.market_cap,
      market_cap_rank: row.market_cap_rank,
      price_change_percentage_24h: row.price_change_percentage_24h,
    };
  });
}

/**
 * Wallet quotes with the market table's live USD numbers, so a holding's
 * price matches the top bar, the table and the coin page, changing at the
 * same moment. PHP follows at the quote's own PHP/USD rate, keeping its
 * exchange-rate move in the 24h change. Coins outside the table, and quotes
 * much newer than a table saved from an earlier visit, stay as they are.
 */
export function withTableQuotes(prices: PriceMap, table: CryptoPrice[] | undefined): PriceMap {
  if (!table?.length) return prices;

  const rows = new Map(table.map((row) => [row.id, row]));
  const out: PriceMap = {};

  for (const [id, quote] of Object.entries(prices)) {
    out[id] = tableQuote(quote, rows.get(id));
  }

  return out;
}

function tableQuote(quote: PriceQuote, row: CryptoPrice | undefined): PriceQuote {
  const rowTime = time(row?.last_updated);
  if (!row || row.current_price == null || rowTime === null) return quote;

  const quoteTime = quote.last_updated_at === null ? null : quote.last_updated_at * 1000;
  if (quoteTime !== null && quoteTime - rowTime > MAX_TABLE_LAG_MS) return quote;

  const usd = row.current_price;
  const usdChange = row.price_change_percentage_24h;
  const phpPerUsd = quote.php !== null && quote.usd ? quote.php / quote.usd : null;
  // The PHP change minus the USD change is the peso's own move that day.
  const fxMove = quote.php_24h_change !== null && quote.usd_24h_change !== null
    ? quote.php_24h_change - quote.usd_24h_change
    : null;

  return {
    usd,
    usd_24h_change: usdChange,
    php: phpPerUsd === null ? quote.php : usd * phpPerUsd,
    php_24h_change: usdChange === null || fxMove === null ? quote.php_24h_change : usdChange + fxMove,
    last_updated_at: Math.floor(rowTime / 1000),
  };
}

/**
 * Biggest 24h gain first, as the Top Gainers list is ranked. Coins without
 * a change go last; ties keep their order.
 */
export function byGainDesc(coins: RankedCoin[]): RankedCoin[] {
  const gain = (coin: RankedCoin) => coin.price_change_percentage_24h ?? -Infinity;

  return [...coins].sort((a, b) => gain(b) - gain(a));
}

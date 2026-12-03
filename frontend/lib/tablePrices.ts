import type { CryptoPrice } from '@/hooks/useCryptoPrices';
import type { RankedCoin } from '@/types/crypto';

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

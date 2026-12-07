"use client";

import { Star, TrendingDown } from "lucide-react";

import CoinListCard from "@/components/coin/CoinListCard";
import { useCoinsByIds, useCryptoPrices, type CryptoPrice } from "@/hooks/useCryptoPrices";
import { useFavorites } from "@/hooks/useFavorites";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { METRIC_INFO } from "@/lib/metricInfo";
import type { RankedCoin } from "@/types/crypto";

function toRanked(coin: CryptoPrice): RankedCoin {
  return { ...coin, price: coin.current_price };
}

/** The biggest 24h drops, worst first. Coins that rose never count. */
export function topLosers(coins: CryptoPrice[], count = 3): CryptoPrice[] {
  return coins
    .filter((coin) => (coin.price_change_percentage_24h ?? 0) < 0)
    .sort((a, b) => (a.price_change_percentage_24h ?? 0) - (b.price_change_percentage_24h ?? 0))
    .slice(0, count);
}

function Favorites({ ids }: { ids: string[] }) {
  // The table's own rows first, so a price here never disagrees with the one
  // below it. Only favorites outside the top 50 need a request.
  const { prices } = useCryptoPrices();
  const listed = prices.filter((coin) => ids.includes(coin.id));
  const missing = prices.length > 0 ? ids.filter((id) => !listed.some((coin) => coin.id === id)) : [];
  const { coins: fetched } = useCoinsByIds(missing);
  // Also drops un-starred coins right away instead of waiting for the refetch.
  const coins = [...listed, ...fetched.filter((coin) => missing.includes(coin.id))];

  return (
    <CoinListCard
      info={METRIC_INFO.favorites}
      subtitle="Coins you starred"
      icon={<Star className="h-4 w-4 text-amber-600" />}
      iconClassName="bg-amber-50"
      href="/?view=favorites#market"
      moreLabel={ids.length === 1 ? "View favorite" : `View all ${ids.length} favorites`}
      coins={coins.map(toRanked)}
      isValidating={false}
      variant="price"
    />
  );
}

function TopLosers() {
  // The list the table and the top bar already load, so this costs no request.
  const { prices } = useCryptoPrices();

  return (
    <CoinListCard
      info={METRIC_INFO.topLosers}
      subtitle="Biggest 24h drops"
      icon={<TrendingDown className="h-4 w-4 text-red-600" />}
      iconClassName="bg-red-50"
      href="/?view=favorites#market"
      moreLabel="Add favorites to see them here"
      coins={topLosers(prices).map(toRanked)}
      isValidating={false}
      variant="price"
    />
  );
}

/**
 * The visitor's favorites, or the day's top losers until they star a coin.
 * Not on phones, where it would push the market table (the LCP) off screen.
 */
export default function FavoritesCard() {
  // False on the server, which can't know the favorites either: the skeleton
  // holds the place, rather than one card flashing before the other.
  const isShown = useMediaQuery("(min-width: 768px)");
  const { favorites } = useFavorites();

  if (!isShown) {
    return <div className="hidden animate-pulse rounded-xl bg-white shadow-sm md:block" aria-hidden="true" />;
  }

  return favorites.length > 0 ? <Favorites ids={favorites} /> : <TopLosers />;
}

import type { Metadata } from "next";
import { TrendingRanking } from "@/components/coin/CoinRanking";
import { getTrending } from "@/lib/serverMarket";

export const metadata: Metadata = {
  title: "Trending Coins | Crypto Tracker",
  description: "The most searched cryptocurrencies in the last 24 hours.",
};

// Rebuilt in the background at most once a minute (ISR), so the list is in
// the HTML and a first visit never waits on the backend.
export const revalidate = 60;

export default async function TrendingPage() {
  return <TrendingRanking initial={await getTrending()} />;
}

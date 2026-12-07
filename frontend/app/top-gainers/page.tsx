import type { Metadata } from "next";
import { TopGainersRanking } from "@/components/coin/CoinRanking";
import { getTopGainers } from "@/lib/serverMarket";

export const metadata: Metadata = {
  title: "Top 50 Gainers | Crypto Tracker",
  description: "The cryptocurrencies with the biggest 24h price gains.",
};

// Rebuilt in the background at most once a minute (ISR), so the list is in
// the HTML and a first visit never waits on the backend.
export const revalidate = 60;

export default async function TopGainersPage() {
  return <TopGainersRanking initial={await getTopGainers()} />;
}

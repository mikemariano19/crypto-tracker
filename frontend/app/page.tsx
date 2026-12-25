import { Suspense } from "react";
import CryptoTable from "@/components/coin/CryptoTable";
import CoinStats from "@/components/coin/CoinStats";
import { CryptoTableFallback, MarketHeading } from "@/components/coin/MarketSection";
import { getTopCoins, getTopGainers, getTrending } from "@/lib/serverMarket";

// Rebuilt in the background at most once a minute (ISR), so visitors always
// get static HTML and never wait on the backend.
export const revalidate = 60;

// A server component: only CoinStats and CryptoTable are client code, so the
// rest of the page is plain HTML with nothing to hydrate.
export default async function Home() {
  // In parallel; the cards' lists are optional, the table is what the page is for.
  const [coins, trending, topGainers] = await Promise.all([
    getTopCoins(),
    getTrending({ optional: true }),
    getTopGainers({ optional: true }),
  ]);

  return (
    <div className="flex flex-col py-4 mx-auto">
      <CoinStats initialTrending={trending} initialTopGainers={topGainers} />

      <section className="w-full pt-6">
        {/* Outside the boundary on purpose: see MarketHeading. */}
        <MarketHeading />

        {/* With server rows, the static HTML is page 1 and the browser
            hydrates it (CryptoTable reads ?page= in its own small boundary).
            Without them (backend down at build), a skeleton stands in until
            the client has data. */}
        {coins ? (
          <CryptoTable initialCoins={coins} />
        ) : (
          <Suspense fallback={<CryptoTableFallback />}>
            <CryptoTable />
          </Suspense>
        )}
      </section>
    </div>
  )
}

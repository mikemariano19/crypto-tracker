"use client";

import Link from "@/components/IntentLink";
import { ArrowDown, ArrowUp } from "lucide-react";

import useGlobalStats from "@/hooks/useGlobalStats";
import { useCryptoPrices } from "@/hooks/useCryptoPrices";
import { useFearGreed } from "@/hooks/useFearGreed";
import { formatCryptoPrice } from "@/lib/formatCryptoPrices";
import { formatCompactUsd, formatFullUsd } from "@/lib/formatCompactUsd";
import { METRIC_INFO } from "@/lib/metricInfo";
import InfoTip from "@/components/InfoTip";

const ITEM = "flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap text-xs tabular-nums";
const LABEL = "text-muted-foreground";
const VALUE = "font-semibold text-foreground";

/** About as wide as the value it stands in for, so its neighbours barely move. */
function Placeholder({ className }: { className: string }) {
  return <span className={`h-3 animate-pulse rounded bg-muted ${className}`} />;
}

function Change({ value }: { value: number | null | undefined }) {
  if (value == null) return null;

  const isUp = value >= 0;

  return (
    <span className={`inline-flex items-center font-semibold ${isUp ? "text-green-700" : "text-red-600"}`}>
      {isUp ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
      {Math.abs(value).toFixed(2)}%
    </span>
  );
}

// alternative.me's bands: 0-24 extreme fear ... 75-100 extreme greed.
// Shades that reach 4.5:1 on white.
function sentimentColor(value: number) {
  if (value < 25) return "text-red-600";
  if (value < 45) return "text-orange-700";
  if (value <= 55) return "text-amber-700";
  if (value < 75) return "text-lime-700";
  return "text-green-700";
}

function CoinTicker({
  id,
  symbol,
  coin,
}: {
  id: string;
  symbol: string;
  coin?: { current_price: number; price_change_percentage_24h: number | null };
}) {
  return (
    <Link href={`/coin/${id}`} className={`${ITEM} group/ticker -outline-offset-2!`}>
      <span className={`${LABEL} transition-colors group-hover/ticker:text-foreground`}>{symbol}</span>
      {coin ? (
        <>
          <span className={VALUE}>${formatCryptoPrice(coin.current_price)}</span>
          <Change value={coin.price_change_percentage_24h} />
        </>
      ) : (
        <Placeholder className="w-28" />
      )}
    </Link>
  );
}

/**
 * One slim line above the nav on every page: BTC and ETH prices, then the
 * whole market. Scrolls sideways on narrow screens.
 */
export default function GlobalStats() {
  const { prices } = useCryptoPrices();
  const { marketCap, changePercentage, volume_24h, btc_dominance } = useGlobalStats();
  const { fearGreed } = useFearGreed();

  const btc = prices.find((coin) => coin.id === "bitcoin");
  const eth = prices.find((coin) => coin.id === "ethereum");

  return (
    <div className="w-full border-b bg-white">
      <div className="mx-auto max-w-5xl px-3 sm:px-4">
        <div className="flex gap-5 overflow-x-auto [scrollbar-width:none] lg:justify-between [&::-webkit-scrollbar]:hidden">
          <CoinTicker id="bitcoin" symbol="BTC" coin={btc} />
          <CoinTicker id="ethereum" symbol="ETH" coin={eth} />

          <div className={ITEM}>
            <InfoTip {...METRIC_INFO.globalMarketCap} exactValue={formatFullUsd(marketCap)} className={LABEL} hideIcon>
              Market Cap
            </InfoTip>
            {marketCap != null ? (
              <>
                <span className={VALUE}>{formatCompactUsd(marketCap)}</span>
                <Change value={changePercentage} />
              </>
            ) : (
              <Placeholder className="w-24" />
            )}
          </div>

          <div className={ITEM}>
            <InfoTip {...METRIC_INFO.globalVolume} exactValue={formatFullUsd(volume_24h)} className={LABEL} hideIcon>
              24h Vol
            </InfoTip>
            {volume_24h != null ? (
              <span className={VALUE}>{formatCompactUsd(volume_24h)}</span>
            ) : (
              <Placeholder className="w-14" />
            )}
          </div>

          <div className={ITEM}>
            <InfoTip {...METRIC_INFO.btcDominance} className={LABEL} hideIcon>
              BTC Dom
            </InfoTip>
            {btc_dominance != null ? (
              <span className={VALUE}>{btc_dominance.toFixed(1)}%</span>
            ) : (
              <Placeholder className="w-10" />
            )}
          </div>

          <div className={ITEM}>
            <InfoTip {...METRIC_INFO.fearGreed} className={LABEL} hideIcon>
              Fear &amp; Greed
            </InfoTip>
            {fearGreed ? (
              <span className={`font-semibold ${sentimentColor(fearGreed.value)}`}>
                {fearGreed.value} {fearGreed.classification ?? ""}
              </span>
            ) : (
              <Placeholder className="w-24" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

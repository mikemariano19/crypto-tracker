"use client"

import FavoritesCard from "@/components/coin/FavoritesCard"
import Trending from "@/components/coin/Trending"
import TopGainers from "@/components/coin/TopGainers"
import type { RankedCoin } from "@/types/crypto"

type CoinStatsProps = {
    // As the server rendered them, so the cards never start empty.
    initialTrending?: RankedCoin[] | null
    initialTopGainers?: RankedCoin[] | null
}

export default function CoinStats({ initialTrending, initialTopGainers }: CoinStatsProps) {
    return (
        // Grid items stretch, so every card in a row shares one height
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <FavoritesCard />
            <Trending initial={initialTrending} />
            <TopGainers initial={initialTopGainers} />
        </div>
    )
}

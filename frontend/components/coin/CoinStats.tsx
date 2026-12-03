"use client"

import FavoritesCard from "@/components/coin/FavoritesCard"
import Trending from "@/components/coin/Trending"
import TopGainers from "@/components/coin/TopGainers"


export default function CoinStats() {
    return (
        // Grid items stretch, so every card in a row shares one height
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <FavoritesCard />
            <Trending />
            <TopGainers />
        </div>
    )
}

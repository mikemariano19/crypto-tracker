import type { Metadata } from "next";
import { Suspense } from "react";

import NewsPage, { NewsView } from "@/components/news/NewsPage";
import NewsSkeleton from "@/components/news/NewsSkeleton";
import { getInitialNews } from "@/lib/serverNews";

export const metadata: Metadata = {
  title: "Crypto News & Sentiment | Crypto Tracker",
  description: "Market-moving crypto news with AI sentiment and trader takes.",
};

// Rebuilt in the background at most every 2 minutes (ISR), so a phone gets
// stories in the HTML instead of waiting for JS and then a sleeping backend.
export const revalidate = 120;

export default async function News() {
  const initial = await getInitialNews();

  return (
    // NewsPage reads its filters from the URL, which needs a Suspense
    // boundary so the rest of the page can still be prerendered. The
    // fallback is the unfiltered view with real stories.
    <Suspense
      fallback={
        initial.feed ? (
          <NewsView search="" initial={initial} />
        ) : (
          <div className="py-4">
            <NewsSkeleton />
          </div>
        )
      }
    >
      <NewsPage initial={initial} />
    </Suspense>
  );
}

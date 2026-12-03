const PULSE = "animate-pulse rounded bg-muted";

/** One line on phones, where the header starts collapsed; the full card above that. */
export function HeaderSkeleton() {
  return (
    <div className="rounded-xl border bg-white shadow-sm" aria-hidden="true">
      <div className="flex h-11 items-center gap-2 px-4 sm:hidden">
        <div className={`h-4 w-32 ${PULSE}`} />
        <div className={`h-4 w-20 rounded-full ${PULSE}`} />
        <div className={`ml-auto h-4 w-14 ${PULSE}`} />
      </div>

      <div className="hidden p-4 sm:block">
        <div className="mb-3 h-11">
          <div className={`h-6 w-56 ${PULSE}`} />
        </div>
        <div className="flex items-center gap-4">
          <div className={`h-27 w-32 rounded-xl ${PULSE}`} />
          <div className="flex flex-1 flex-col gap-3">
            <div className={`h-6 w-full rounded-full ${PULSE}`} />
            <div className={`h-15 w-full rounded-lg ${PULSE}`} />
            <div className={`h-25 w-full rounded-lg lg:h-20 ${PULSE}`} />
          </div>
        </div>
        <div className={`mt-3 h-4 w-64 ${PULSE}`} />
      </div>
    </div>
  );
}

/** Four rows of the sentiment-by-coin list, at the height of the real ones. */
export function AssetListSkeleton() {
  return (
    <div aria-hidden="true">
      <div className={`mb-2 h-4 w-44 ${PULSE}`} />
      <div className="space-y-0.5">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="py-2">
            <div className={`mb-1.5 h-4 w-full ${PULSE}`} />
            <div className={`h-4 w-full rounded-full ${PULSE}`} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function StoryCardSkeleton() {
  return (
    <div className="rounded-xl border bg-white p-4 shadow-sm sm:p-5" aria-hidden="true">
      <div className="mb-3 flex gap-3">
        <div className={`h-4 w-24 rounded-full ${PULSE}`} />
        <div className={`h-4 w-20 ${PULSE}`} />
      </div>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-5">
        <div className="flex flex-col gap-2">
          <div className={`aspect-2/1 w-full rounded-xl sm:aspect-16/10 ${PULSE}`} />
          <div className={`h-3 w-32 ${PULSE}`} />
          <div className={`h-4 w-11/12 ${PULSE}`} />
          <div className={`h-4 w-2/3 ${PULSE}`} />
        </div>
        <div className="flex flex-col gap-2.5">
          <div className={`h-3.5 w-full ${PULSE}`} />
          <div className={`h-3.5 w-5/6 ${PULSE}`} />
          <div className={`h-3.5 w-3/4 ${PULSE}`} />
          <div className={`mt-1 h-5 w-full rounded-full ${PULSE}`} />
          <div className={`h-8 w-full rounded-lg ${PULSE}`} />
        </div>
      </div>
    </div>
  );
}

/**
 * Same footprint as the loaded page (header + 6 cards), so nothing jumps.
 */
export default function NewsSkeleton({ withHeader = true }: { withHeader?: boolean }) {
  return (
    <div className="flex flex-col gap-3" role="status" aria-label="Loading news">
      {withHeader && <HeaderSkeleton />}
      {Array.from({ length: 6 }).map((_, index) => (
        <StoryCardSkeleton key={index} />
      ))}
    </div>
  );
}

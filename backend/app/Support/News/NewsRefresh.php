<?php

namespace App\Support\News;

use App\Jobs\FetchNews;
use App\Models\NewsBatch;
use App\Models\NewsCluster;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

/**
 * Starts a news fetch when a visitor finds the feed empty, as on a fresh
 * install or after the scheduler has been asleep. The feed is a public GET, so
 * the cooldown is what stops visitors from triggering repeated runs.
 */
class NewsRefresh
{
    private const FETCHING_KEY = 'news:fetching';

    private const COOLDOWN_KEY = 'news:auto-fetch-cooldown';

    private const STALE_CHECK_KEY = 'news:stale-check-cooldown';

    // Matches FetchNews::$timeout. If no worker picks the job up, the page
    // stops showing "fetching" after this long.
    private const TTL_SECONDS = 600;

    /**
     * Queues a fetch when no run has started for a whole schedule interval.
     * The free host sleeps when idle, so the scheduler misses most of its
     * on-the-hour runs; the visit that wakes it catches the feed up instead.
     * Quiet: the feed still has stories, so the page shows no "fetching".
     */
    public static function startIfStale(): void
    {
        // Checked at most once per cooldown, so busy feeds don't query on
        // every request.
        if (!Cache::add(self::STALE_CHECK_KEY, true, self::TTL_SECONDS)) {
            return;
        }

        $since = CarbonImmutable::now()->subHours(NewsSchedule::intervalHours());

        // A failed run counts too: retrying it every visit would hammer the
        // sources. 'analysis' batches come from news:analyze, not a fetch.
        $recent = NewsBatch::whereIn('status', ['running', 'published', 'failed'])
            ->where('started_at', '>=', $since)
            ->exists();

        if ($recent) {
            return;
        }

        try {
            // ShouldBeUnique drops this if a run is already queued.
            FetchNews::dispatch();
        } catch (\Throwable $e) {
            Log::warning('Could not queue news fetch', ['message' => $e->getMessage()]);
        }
    }

    /**
     * @return bool whether a fetch is under way
     */
    public static function startIfEmpty(): bool
    {
        if (!self::isFeedEmpty()) {
            return self::isFetching();
        }

        if (Cache::add(self::COOLDOWN_KEY, true, self::TTL_SECONDS)) {
            Cache::put(self::FETCHING_KEY, true, self::TTL_SECONDS);

            try {
                FetchNews::dispatch();
            } catch (\Throwable $e) {
                // Reading the feed must still work; the cooldown limits retries.
                self::finished();

                Log::warning('Could not queue news fetch', ['message' => $e->getMessage()]);
            }
        }

        return self::isFetching();
    }

    public static function isFetching(): bool
    {
        return Cache::has(self::FETCHING_KEY);
    }

    public static function finished(): void
    {
        Cache::forget(self::FETCHING_KEY);
    }

    /**
     * Ignores filters: a coin with no stories doesn't mean the feed is empty.
     */
    private static function isFeedEmpty(): bool
    {
        return !NewsCluster::whereNotNull('primary_article_id')
            ->where('trader_relevance', '>=', (int) config('news.min_relevance'))
            ->where('latest_published_at', '>=', CarbonImmutable::now()->subHours(max(NewsFeed::RANGES)))
            ->exists();
    }
}

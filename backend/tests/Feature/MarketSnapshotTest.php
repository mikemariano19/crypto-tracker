<?php

namespace Tests\Feature;

use App\Support\MarketData;
use App\Support\StaleCache;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * Table pages 1-5 and the top gainers come from one CoinGecko snapshot, and
 * every other price (trending, coin pages, favorites, wallets) follows it
 * for coins it holds, so the same coin shows the same price everywhere.
 */
class MarketSnapshotTest extends TestCase
{
    private function coin(int $rank, float $price): array
    {
        return [
            'id' => "coin-{$rank}",
            'name' => "Coin {$rank}",
            'symbol' => "c{$rank}",
            'image' => null,
            'market_cap_rank' => $rank,
            'current_price' => $price,
            'market_cap' => 1_000_000 - $rank,
            'total_volume' => 1_000,
            // Alternating gains and losses, the gains growing with rank.
            'price_change_percentage_24h' => $rank % 2 === 0 ? $rank / 10 : -1.0,
            'last_updated' => '2026-12-08T10:00:00.000Z',
        ];
    }

    private function fakeMarkets(float $price): void
    {
        Http::fake(function (Request $request) use ($price) {
            parse_str(parse_url($request->url(), PHP_URL_QUERY) ?? '', $query);

            if (!str_contains($request->url(), '/coins/markets')) {
                return Http::response([], 404);
            }

            $perPage = (int) $query['per_page'];
            $start = ((int) $query['page'] - 1) * $perPage + 1;

            return Http::response(array_map(fn ($rank) => $this->coin($rank, $price), range($start, $start + $perPage - 1)));
        });
    }

    public function test_pages_one_to_five_and_the_top_gainers_share_one_upstream_call(): void
    {
        $this->fakeMarkets(10.0);

        $page1 = $this->getJson('/api/coin')->assertOk();
        $page2 = $this->getJson('/api/coin?page=2')->assertOk();
        $page5 = $this->getJson('/api/coin?page=5')->assertOk();
        $gainers = $this->getJson('/api/top-gainers')->assertOk();

        Http::assertSentCount(1);
        Http::assertSent(fn (Request $request) => str_contains($request->url(), 'per_page=250'));

        $this->assertCount(50, $page1->json('data'));
        $this->assertSame('coin-1', $page1->json('data.0.id'));
        $this->assertSame('coin-51', $page2->json('data.0.id'));
        $this->assertSame('coin-250', $page5->json('data.49.id'));

        // Same snapshot, same moment.
        $this->assertSame($page1->json('cached_at'), $gainers->json('cached_at'));

        // Ranked by gain, gainers only, at most 50.
        $changes = array_column($gainers->json('data'), 'price_change_percentage_24h');
        $this->assertCount(50, $changes);
        $this->assertSame('coin-250', $gainers->json('data.0.id'));
        $this->assertEquals(10, $gainers->json('data.0.price'));
        $this->assertSame($changes, collect($changes)->sortDesc()->values()->all());
        $this->assertTrue(min($changes) > 0);

        // Each view keeps its own ETag, so a 304 never serves another page.
        $this->assertNotSame($page1->headers->get('ETag'), $page2->headers->get('ETag'));
    }

    public function test_a_coin_shows_the_same_price_in_the_table_and_the_top_gainers(): void
    {
        $this->fakeMarkets(42.5);

        $table = collect($this->getJson('/api/coin?page=5')->json('data'))->keyBy('id');
        $gainer = $this->getJson('/api/top-gainers')->json('data.0');

        $this->assertSame($table[$gainer['id']]['current_price'], $gainer['price']);
    }

    public function test_pages_past_the_snapshot_are_fetched_on_their_own(): void
    {
        $this->fakeMarkets(1.0);

        $this->getJson('/api/coin?page=6')->assertOk()->assertJsonPath('data.0.id', 'coin-251');

        Http::assertSent(fn (Request $request) => str_contains($request->url(), 'per_page=50')
            && str_contains($request->url(), 'page=6'));
    }

    // ---- Every other price on the site follows the snapshot ----

    /** Seeds the snapshot (BTC at 50,000 up 2%, rank 120 coin at 3.5) and a 58 PHP rate. */
    private function seedSnapshot(): void
    {
        StaleCache::put(MarketData::TOP_COINS_KEY, [
            [...$this->coin(1, 50_000), 'id' => 'bitcoin', 'price_change_percentage_24h' => 2.0, 'high_24h' => 51_000, 'low_24h' => 48_000, 'price_change_24h' => 980.0],
            [...$this->coin(120, 3.5), 'id' => 'midcap', 'price_change_percentage_24h' => -4.0],
        ]);
        StaleCache::put(MarketData::EXCHANGE_RATES_KEY, [
            ['code' => 'php', 'name' => 'Philippine Peso', 'unit' => '₱', 'per_usd' => 58.0],
        ]);
    }

    public function test_trending_shows_the_snapshot_price(): void
    {
        $this->seedSnapshot();
        Http::preventStrayRequests();
        Http::fake(['*/search/trending' => Http::response(['coins' => [
            ['item' => ['id' => 'midcap', 'name' => 'Midcap', 'symbol' => 'mid', 'market_cap_rank' => 120, 'data' => ['price' => 3.41, 'price_change_percentage_24h' => ['usd' => -3.0]]]],
            ['item' => ['id' => 'tiny', 'name' => 'Tiny', 'symbol' => 'tny', 'market_cap_rank' => 900, 'data' => ['price' => 0.02, 'price_change_percentage_24h' => ['usd' => 9.0]]]],
        ]])]);

        $this->getJson('/api/trending')
            ->assertOk()
            ->assertJsonPath('data.0.price', 3.5)
            ->assertJsonPath('data.0.price_change_percentage_24h', -4)
            // Outside the snapshot: its own numbers.
            ->assertJsonPath('data.1.price', 0.02);
    }

    public function test_a_coin_page_shows_the_snapshot_quote(): void
    {
        $this->seedSnapshot();
        Http::preventStrayRequests();
        Http::fake(['*/coins/bitcoin*' => Http::response([
            'id' => 'bitcoin',
            'name' => 'Bitcoin',
            'symbol' => 'btc',
            'market_data' => [
                'current_price' => ['usd' => 49_870],
                'high_24h' => ['usd' => 50_500],
                'price_change_percentage_24h' => 1.7,
                'price_change_percentage_30d_in_currency' => ['usd' => 12.0],
            ],
        ])]);

        $this->getJson('/api/coin/bitcoin')
            ->assertOk()
            ->assertJsonPath('data.price', 50_000)
            ->assertJsonPath('data.price_change_percentage_24h', 2)
            ->assertJsonPath('data.high_24h', 51_000)
            ->assertJsonPath('data.low_24h', 48_000)
            // Ranges the table doesn't have stay the profile's.
            ->assertJsonPath('data.price_change_percentage_30d', 12);
    }

    public function test_favorites_in_the_snapshot_cost_no_call(): void
    {
        $this->seedSnapshot();
        Http::preventStrayRequests();
        Http::fake();

        $this->getJson('/api/coin?ids=midcap,bitcoin')
            ->assertOk()
            ->assertJsonPath('data.0.id', 'bitcoin')
            ->assertJsonPath('data.1.current_price', 3.5);

        Http::assertNothingSent();
    }

    public function test_favorites_outside_the_snapshot_are_fetched_alone_and_ranked_in(): void
    {
        $this->seedSnapshot();
        Http::preventStrayRequests();
        Http::fake(['*/coins/markets*' => Http::response([[...$this->coin(400, 0.5), 'id' => 'deep']])]);

        $this->getJson('/api/coin?ids=bitcoin,deep,midcap')
            ->assertOk()
            ->assertJsonPath('data.*.id', ['bitcoin', 'midcap', 'deep'])
            ->assertJsonPath('data.0.current_price', 50_000);

        Http::assertSent(fn (Request $request) => str_contains(urldecode($request->url()), 'ids=deep')
            && !str_contains(urldecode($request->url()), 'bitcoin'));
    }

    public function test_wallet_prices_in_the_snapshot_match_the_table(): void
    {
        $this->seedSnapshot();
        Http::preventStrayRequests();
        Http::fake(['*/simple/price*' => Http::response([
            'tiny' => ['usd' => 0.02, 'php' => 1.2, 'usd_24h_change' => 9.0, 'php_24h_change' => 9.1, 'last_updated_at' => 1],
        ])]);

        $this->getJson('/api/prices?ids=bitcoin,tiny')
            ->assertOk()
            ->assertJsonPath('data.bitcoin.usd', 50_000)
            // In PHP at the site's exchange rate, with the change the table shows.
            ->assertJsonPath('data.bitcoin.php', 2_900_000)
            ->assertJsonPath('data.bitcoin.php_24h_change', 2)
            ->assertJsonPath('data.tiny.usd', 0.02);

        // Only the coin outside the snapshot was asked for.
        Http::assertSent(fn (Request $request) => str_contains(urldecode($request->url()), 'ids=tiny'));
        Http::assertSentCount(1);
    }

    public function test_an_old_snapshot_is_not_used(): void
    {
        $this->seedSnapshot();
        $this->travel(11)->minutes();
        Http::preventStrayRequests();
        Http::fake(['*/simple/price*' => Http::response([
            'bitcoin' => ['usd' => 51_200, 'php' => 2_969_600, 'usd_24h_change' => 4.4, 'php_24h_change' => 4.4, 'last_updated_at' => 1],
        ])]);

        $this->getJson('/api/prices?ids=bitcoin')->assertOk()->assertJsonPath('data.bitcoin.usd', 51_200);
    }
}

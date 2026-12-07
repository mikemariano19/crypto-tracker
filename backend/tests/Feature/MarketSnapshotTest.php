<?php

namespace Tests\Feature;

use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * Table pages 1-5 and the top gainers come from one CoinGecko snapshot, so
 * the same coin shows the same price in all of them.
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
}

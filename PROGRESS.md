# AI Price Insight: Progress

Last updated: 2026-11-06. Branch: `feature/news`.

**Status:** all 7 spec phases and the mobile bottom nav are written, built and browser-checked (2026-11-06 afternoon). One open bug: a slow first Analyze click can hit Next's 30-second proxy limit (see "Problems"). Nothing is committed or deployed.

## Start here next

1. Enable OPcache locally and in the Dockerfile (see "Problems").
2. Decide on `backend/.env.example` (see "Problems").
3. Try swiping and long-pressing on a real phone. Touch has only been simulated.
4. Commit, then do the deploy checks.

## Checked on 2026-11-06 (afternoon)

- `npm run build` passes. Frontend 191/191 tests, type check clean. Backend 210/211.
- `ExampleTest` fails on `main` too: `bootstrap/app.php` never loads `routes/web.php`, so `/` is a 404. Not caused by this branch.
- Headless Chrome, production build: desktop 7D and 1D with analysis (1D is 48 candles at 30 minutes, so the "previous range" fix works), pesos plus dark mode, phone 390px light and dark, tablet 820px, and `/coin/pepe` (shows "AI analysis available for top coins."). All rendered correctly.
- Small label overlaps: the EMA20 price tag covers an axis label, and the RSI pane's "50" label hides under the RSI tag. Cosmetic.
- Not checked: the expiry "Refresh analysis" button (needs a 1-hour or 6-hour wait).

## What's built

| Part | What it does | Main files |
|---|---|---|
| Bottom nav | Phones and tablets under 1024px get a bottom bar that hides on scroll down. The top bar keeps the logo and dark mode button. | `components/coin/BottomNav.tsx`, `hooks/useHideOnScroll.ts` |
| Phase 1: chart data | `GET /api/coins/{id}/chart?tf=1d\|7d`, cached 5 minutes | `app/Services/Insight/ChartData.php`, `config/insight.php` |
| Phase 2: analysis | Zones, EMA, RSI, volume and trend, calculated in code | `app/Services/Insight/TechnicalAnalysis.php` |
| Phase 3: AI outlook | `POST` and `GET /api/insight/{id}`, shared cache, lock, rate limit, budget, price-mention check | `PriceInsight.php`, `InsightOutlook.php`, `InsightBudget.php`, `ClaudeInsightClient.php`, `app/Support/ClaudeJsonClient.php` |
| Phase 4: new chart | Lightweight Charts replaces the old chart. 1D and 7D are candles; 30D, 90D and 1Y are a line. | `components/coin/CryptoChart.tsx`, `InsightChart.tsx`, `hooks/useCoinChart.ts` |
| Phase 5: Analyze flow | Button, zones, EMA lines, RSI and volume panes, toggles, key levels, outlook panel, all states | `components/coin/insight/*`, `zonesPrimitive.ts`, `hooks/useInsight.ts` |
| Phase 6: polish | News pins and link list, screen-reader text, disclaimer, phone layout | `NewsPinList.tsx`, `lib/insight.ts` |
| Phase 7: accuracy | Stores each outlook, scores it hourly, and shows the result after 20 scored outlooks | `OutlookAccuracy.php`, `app/Models/InsightOutlook.php`, new migration |

`CLAUDE.md` is updated to match. A new dependency was added: `lightweight-charts@5.2.1`.

## Test results (last run)

- **Frontend:** 191 of 191 tests pass. Type check is clean. Lint is clean on `components/coin`, `components/ThemeToggle.tsx`, `hooks`, `lib`, `types` and `app`.
- **Backend:** 210 of 211 tests pass. The failure is `ExampleTest`, where `/` returns 404. I didn't change that test or `routes/web.php`, but never confirmed it also fails without my changes.

### Checked in Chrome after the latest fixes

- Desktop 7D with the analysis on: all candles show, zone labels are readable, news pins appear, and the toggles and Clear work.
- The coin page still loads the chart after the "previous range" fix (trace only, about 28 seconds on the slow local server).

### Not rechecked after the latest fixes

- 1D on desktop, which is the view that exposed the "previous range" bug. Unit tests cover the fix, but it hasn't been seen in a browser.
- Pesos, dark mode, phone, tablet, a coin outside the list, and the expiry "Refresh analysis" button. These passed in one earlier run, before the refit, pin and "previous range" fixes.

### Never run against real data

- Phase 7 scoring. It's covered by tests with a faked price. The first real scores need a 1-day or 7-day wait.
- Everything in production.

## What's left

1. ~~Browser check~~ and ~~`npm run build`~~: done 2026-11-06, see above.
2. ~~Fix the 30-second proxy limit~~: done, see "Problems".
3. Fill in the review doc. Phases 1 to 4 are written, but the "Start here", Phases 5 to 7, spec differences and deploy checklist sections are still empty placeholders: https://claude.ai/artifact/9Asp9SfrSpsHzVGjv7zUrz
4. Commit, once you've reviewed it.
5. Do the deploy checks below.

## Before or right after deploying

- **Render AI key:** confirm `AI_PROVIDER_API_KEY` is set on Render. Production showed `analyzedLast24h: 0`, and a missing key is the likely cause, but this is unconfirmed. Without it, news stays "pending" and insight shows "unavailable".
- **Migration:** `start.sh` runs it automatically on deploy. I ran it on the local SQLite database too, which added the `insight_outlooks` table.
- **Rate limit by IP:** the app doesn't trust proxy headers, so all visitors may count as one IP on Vercel and Render and share the 10-per-minute limit. Check this on the first deploy, before changing anything. The existing 120-per-minute limit has the same risk.
- **POST through the rewrite:** the POST goes through the Next rewrite. That worked locally, but hasn't been tried on Vercel.

## Your decisions so far

- 1D has no EMA50, because CoinGecko's free tier gives only 48 candles there.
- Zone strength has no volume bonus.
- `tether`, `usd-coin`, `usds` and `figure-heloc` are removed from analysis, leaving 16 coins.
- The new chart replaces the old one and keeps 1D, 7D, 30D, 90D and 1Y.
- The logo stays top left. A tilted tablet (1024px and up) gets the laptop view.

## Choices I made that you can overrule

- **1D trend:** up means price above EMA20 and EMA20 rising over 5 candles. Down is the reverse.
- **Zone strength:** touches plus 1 if the latest touch is recent. 4 or more is strong, 3 is moderate, lower is weak.
- **Volume labels:** 20% or more from average is high or low. The data is CoinGecko's rolling 24h total, not per-candle volume.
- **AI text:** levels are named only by id (R1, S1), and any answer that writes a price is rejected and retried once. This check can occasionally reject a good answer.
- **Failed outlooks:** cached for 10 minutes, the same as the spec's rule for a paused budget.
- **Budget:** insight shares the news token budget unless `INSIGHT_DAILY_AI_TOKEN_BUDGET` is set. That leaves roughly 25 new analyses a day.
- **Accuracy scoring:**
  - A move inside the flat band counts as flat: 0.5% on 1D, 2% on 7D.
  - A check more than 6 hours late closes without a score.
  - The number covers all coins, per timeframe, and stays hidden until 20 scored outlooks.
  - Overlapping 1D windows aren't de-duplicated, so scores aren't fully independent.

## Differences from the spec

- **Button position:** AI Analyze sits in the chart header, not sticky at the bottom, because the bottom nav is there on phones.
- **RSI and volume:** these are panes inside one chart rather than separate components, so their time axes can't drift. Toggles do the collapsing on mobile.
- **News pins:** arrows for bullish and bearish, a circle for neutral, not plain dots, so color is never the only signal. A mouse click opens the story; touch users get the link list.
- **Rate-limit message:** an inline message in the card, not a toast.
- **Zones:** all zones in a timeframe have the same width, because the spec's clustering rule always produces the minimum width.
- **Prompt caching:** skipped, because the prompt is under the minimum size.
- **Spec file:** `PRICE_INSIGHT_SPEC.md` isn't in the repo. It was only pasted into the chat, so add it if you want it kept.

## Problems and known quirks

- **30-second proxy limit (fixed 2026-11-06).** Next's rewrite proxy drops any request after 30 seconds (measured: 28 s passes, 32 s fails). Fixes:
  - The 7D chart now fetches the 30-day history (same 4-hour candles) and shows the last 7 days, storing the full history for the analysis. The first 7D click no longer makes two CoinGecko calls.
  - A whole-run deadline (`insight.deadline_seconds`, 25 s). The AI gets the time left, the SDK no longer retries, and the second attempt is skipped under `insight.min_ai_seconds` (8 s). A run cut short isn't cached and expires at once, so the visitor gets "Refresh analysis".
  - Measured on plain `artisan serve`: first 7D click 14.3 s, down from 25 s.
  - Vercel's own limit for external rewrites is still unconfirmed.
- **Root cause of local slowness (found 2026-11-06 evening): Avast.** `AvastSvc` used about 64% of the CPU, and PHP ran about 50x slower than normal: a 20M-step loop took 20 s, even with `php -n`. OpenSSL loading the CA bundle took 6.7 s, so every CoinGecko call spent about 8 s in the TLS handshake, while Git's openssl loaded the same file in 0.45 s. Fix: add Avast exceptions for `C:\php-8.4.16-nts-Win32-vs17-x64\` and the project folder. OPcache is now on in php.ini (backup at `php.ini.bak-before-opcache`), which took cached requests from about 3 s to 0.4–0.9 s.
- **Home page "Failed to load prices" after a coin page (local only).** Caused by the slow single-threaded local server: the coin page's polling queues up, and the home page's requests pass the frontend's 10-second timeout. Goes away with OPcache (below).
- **Production has no OPcache either.** `php:8.4-cli` doesn't enable it. Adding `RUN docker-php-ext-enable opcache` to the Dockerfile would make every request cheaper. Not done yet.
- **Local API slowness, cause found.** OPcache isn't enabled in `C:\php-8.4.16-nts-Win32-vs17-x64\php.ini`, so every request recompiled Laravel (about 3 s each). Also, stopping `artisan serve` can leave its `php -S` child on port 8000, and two servers then fight over the SQLite file (a `select 1` took 15 s). With OPcache on and stray processes killed, cached responses take 50–200 ms. To run with OPcache without editing php.ini, start from `backend/public`: `php -d zend_extension=C:/php-8.4.16-nts-Win32-vs17-x64/ext/php_opcache.dll -d opcache.enable=1 -S 127.0.0.1:8000 ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php`
- **`backend/.env.example`:** an uncommitted change that isn't mine removes the AI settings. Decide whether to keep it before committing.
- **`content/about.ts`:** still marks AI sentiment as "coming soon" in the How It Works diagram. I left it alone.
- **`pint --test`:** flags `!$x` spacing in my files and in existing code. I matched the existing style.
- **Long ranges:** can show a higher low than short ones, because the line uses hourly prices and misses brief wicks.
- **TradingView logo:** it stays in the chart corner because the library's licence requires attribution.
- **Possibly still running from my testing:** `php artisan serve --port=8000` and `npm run dev` on port 3000. The other PHP processes (`reverb:start`, an `artisan serve` on 8001, the VS Code language server) aren't ones I could confirm as mine, so I left them.

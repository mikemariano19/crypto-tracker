# CryptoTracker

Track crypto prices, market news, AI chart analysis and your holdings in one place, with the alerts you choose.

CryptoTracker is a free crypto market dashboard. It needs no account, keeps your wallet data in your browser, and installs on your phone like an app.

**Stack:** Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Laravel 13 · PHP 8.4 · PostgreSQL / SQLite · Claude API

**[Live demo](https://crypto-tracker-eight.vercel.app)**

![Market dashboard with top movers, trending coins and the price table](docs/screenshots/market.png)

| Coin page | News and sentiment |
| --- | --- |
| ![Bitcoin page with price, 24h range and candle chart](docs/screenshots/coin.png) | ![News page with market sentiment and top stories](docs/screenshots/news.png) |

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [How it works](#how-it-works)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Commands](#commands)
- [API](#api)
- [Deployment](#deployment)
- [Privacy](#privacy)
- [Roadmap](#roadmap)
- [Data sources](#data-sources)
- [Disclaimer](#disclaimer)

## Features

### Market data

- Top 1,000 coins by market cap, 50 per page, with price, 1h / 24h / 7d change, 24h volume and market cap
- Trending coins, top gainers, total market cap and volume, BTC dominance, and the Fear & Greed Index
- Coin search and a favorites list
- Prices shown in dozens of fiat currencies
- Plain-language explanations for market terms such as FDV and circulating supply

### Coin pages

- Candle charts for 1D, 7D, 30D, 90D and 1Y
- Market cap, fully diluted valuation, volume, supply, all-time high and low, and 24h price range
- Currency converter, your own holdings of the coin, related news, exchange markets and official links

### AI price analysis

- On-demand analysis of 1D, 7D and 30D charts for 16 major coins, including BTC, ETH, SOL and XRP
- Support and resistance zones, EMA, RSI, volume and trend, all **calculated in code**
- A short AI outlook that can only refer to those calculated levels; answers that write a price of their own are rejected
- Past outlooks are scored against what the price did, and the hit rate appears only after 20 scored outlooks

### News and sentiment

- Headlines from six crypto outlets, with duplicates removed and stories about the same event grouped together
- Rule-based relevance scoring, so the most market-moving stories rank first
- AI sentiment split (bullish / neutral / bearish), a short summary and a trader take on the top stories
- Overall market sentiment, a sentiment trend chart and sentiment by coin
- Filters for sentiment, coin, impact and time range, sorted by latest or impact

### Portfolio

- Watch-only tracking across any number of named wallets and exchanges
- Live total value, 24h change and allocation
- Exact decimal arithmetic, with no floating-point rounding errors
- Export and import backups, by merging or replacing
- Rejects text that looks like a seed phrase or private key

### Alerts

Web push notifications for phone and desktop, all opt-in:

| Alert | Sent when |
| --- | --- |
| Price | A coin reaches a price you set |
| Big moves | A favorite or held coin moves 8% in 4 hours, or breaks a key support or resistance zone |
| Market | Total market cap moves 5% in 24 hours, or BTC moves 7% in 4 hours |
| News | A high-impact story breaks, or overall sentiment shifts |
| Daily brief | At the time you choose |

Alerts are capped at 5 a day (the daily brief is not counted), with a cooldown per coin and optional quiet hours.

### App experience

- Installable Progressive Web App
- Dark mode that follows your device or your choice
- Responsive layout with bottom navigation on phones
- Last loaded data appears instantly on refresh
- Price changes use arrows and signs as well as color

## Tech stack

| Area | Technology |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui, Radix UI |
| Data and charts | SWR, Lightweight Charts, Recharts, Zod, decimal.js |
| Backend | Laravel 13, PHP 8.4, queues and scheduler |
| Database | SQLite locally, PostgreSQL in production |
| AI | Claude API through the Anthropic PHP SDK, with structured output (Claude Haiku 5.5 by default) |
| Realtime and push | Laravel Reverb, Laravel Echo, Web Push (VAPID), service worker |
| Testing | Vitest, Testing Library, PHPUnit |
| Hosting | Vercel (frontend), Docker (backend) |

## How it works

```mermaid
flowchart LR
    Browser["Browser<br/>wallets, favorites, settings"] -->|"/api/*"| Next["Next.js"]
    Next -->|rewrite| API["Laravel API"]
    API --> Cache["Shared cache"]
    Cache --> CG["CoinGecko"]
    API --> DB[("Database")]
    Jobs["Scheduler and queue"] --> Cache
    Jobs --> DB
    Jobs --> RSS["News feeds"]
    Jobs --> Claude["Claude API"]
    API -->|AI Analyze| Claude
    Jobs -->|Web Push| Browser
```

- **Works within API limits.** All CoinGecko calls go through one client with a per-minute budget. Responses are cached and shared by all visitors, and if CoinGecko is down the last good data is served and marked as stale.
- **AI costs are capped.** News and price analysis share a daily token budget. Without an AI key, or once the budget runs out, news ranking and calculated chart levels keep working.
- **One failure stays contained.** A broken news source never stops the rest of the update.

```
crypto-tracker/
├── frontend/          Next.js app
│   ├── app/           Pages and layouts
│   ├── components/    UI, grouped by feature
│   ├── hooks/         Data and browser-storage hooks
│   └── lib/           Money, wallet, chart and push logic
└── backend/           Laravel JSON API
    ├── app/Support/   Caching, news pipeline and push alerts
    ├── app/Services/  AI price insight
    ├── config/        News, insight and push settings
    └── routes/        API routes and scheduled commands
```

## Getting started

### Requirements

- PHP 8.4+ and Composer
- Node.js 20.9+ and npm

### 1. Clone

```bash
git clone https://github.com/mikemariano19/crypto-tracker.git
cd crypto-tracker
```

### 2. Start the backend

```bash
cd backend
composer setup
composer dev
```

This starts the API on `http://localhost:8000`, along with the queue worker and scheduler.

### 3. Start the frontend

In a second terminal, from the project root:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`. Market data and news work without any API keys.

## Configuration

### Backend (`backend/.env`)

| Variable | Purpose |
| --- | --- |
| `FRONTEND_URLS` | Allowed frontend origins, separated by commas |
| `COINGECKO_API_KEY` | Optional. Raises the call budget from 8 to 25 per minute |
| `AI_PROVIDER_API_KEY` | Claude API key. AI features are off without it |
| `AI_MODEL` | Claude model to use |
| `NEWS_DAILY_AI_TOKEN_BUDGET` | Daily AI token limit (default 60,000) |
| `NEWS_FETCH_INTERVAL_HOURS` | Hours between news updates, 2 to 12 (default 6) |
| `CRYPTOCOMPARE_API_KEY` | Optional. Adds CryptoCompare as a news source |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Web push keys and contact address. Push is off without the keys |
| `PUSH_CRON_SECRET` | Lets an external scheduler trigger alert checks |

Create the push keys with `php artisan push:vapid`. On Windows, first set `OPENSSL_CONF` to `extras\ssl\openssl.cnf` in your PHP folder.

### Frontend (`frontend/.env.local`)

| Variable | Purpose |
| --- | --- |
| `API_BACKEND_URL` | Backend address (default `http://localhost:8000`) |
| `NEXT_PUBLIC_SITE_URL` | Public site address, used for metadata and share images |
| `NEXT_PUBLIC_API_URL` | Optional. Calls the backend directly instead of through Next.js |
| `NEXT_PUBLIC_REVERB_APP_KEY`, `_HOST`, `_PORT`, `_SCHEME` | Optional. WebSocket settings for live news updates |

## Commands

Run these in `backend/`:

| Command | What it does |
| --- | --- |
| `composer dev` | Start the API, queue worker and scheduler |
| `composer test` | Run the backend tests |
| `vendor/bin/pint` | Format PHP code |
| `php artisan market:warm` | Refresh cached market data |
| `php artisan news:fetch --sync` | Run the news update now |
| `php artisan news:analyze` | Run AI sentiment on recent stories (uses AI credits) |
| `php artisan news:demo` | Add sample sentiment for local UI work |
| `php artisan insight:resolve` | Score AI outlooks whose window has passed |
| `php artisan push:check` | Send any alerts that are due |
| `php artisan reverb:start` | Start the WebSocket server |

Run these in `frontend/`:

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Build for production |
| `npm run lint` | Check code style |
| `npm test` | Run the frontend tests |

## API

JSON responses from the data endpoints use one envelope:

```json
{ "success": true, "source": "...", "stale": false, "cached_at": "...", "data": {} }
```

Errors return `{ "success": false, "error": "..." }`.

| Endpoint | Returns |
| --- | --- |
| `GET /api/coin` | Market table |
| `GET /api/coin/{id}` | Coin profile |
| `GET /api/coin/{id}/markets` | Exchanges trading the coin |
| `GET /api/coins/{id}/chart` | Price candles |
| `GET /api/insight/{id}` | Stored AI price analysis |
| `POST /api/insight/{id}` | Runs an AI price analysis (rate limited) |
| `GET /api/top-gainers`, `/api/trending` | Market movers |
| `GET /api/market-stats`, `/api/fear-greed` | Market overview |
| `GET /api/prices`, `/api/exchange-rates` | Coin prices and currency rates |
| `GET /api/search`, `/api/coin-list` | Coin lookup |
| `GET /api/wallet-providers` | Wallets and exchanges for the portfolio |
| `GET /api/news`, `/api/news/{clusterId}` | News stories |
| `GET /api/news/sentiment/global`, `/api/news/sentiment/trend` | Market sentiment |
| `/api/push/*` | Push subscription, settings and alerts |

## Deployment

- **Frontend:** deploy to Vercel with `frontend/` as the root directory, and set `API_BACKEND_URL` and `NEXT_PUBLIC_SITE_URL`.
- **Backend:** build `backend/Dockerfile` on any container host, such as Render. One container runs the migrations, API, queue worker and scheduler.
- **Database:** use PostgreSQL through `DB_URL`, with `CACHE_STORE=database`. The container's filesystem is temporary, so SQLite data would be lost.
- **Hosts that sleep:** have an external scheduler call `POST /api/push/check` every 10 minutes with the `X-Cron-Secret` header, so alerts still go out.

## Privacy

- No accounts and no tracking cookies.
- Wallets and amounts stay in your browser. Only coin IDs are sent, to look up prices.
- For alerts, the server stores your browser's push subscription, your settings, the coins and prices you pick, and the IDs of the coins you watch. It never stores amounts.
- The app never asks for seed phrases, private keys or exchange API keys.
- Clearing your browser data deletes your wallets, so export a backup first.

## Roadmap

- Cost basis and profit/loss tracking
- AI price analysis for more coins
- Alert history that follows you across devices

## Data sources

- Market data from [CoinGecko](https://www.coingecko.com)
- Fear & Greed Index from [Alternative.me](https://alternative.me/crypto/fear-and-greed-index/)
- Headlines from [CoinDesk](https://www.coindesk.com), [The Block](https://www.theblock.co), [Cointelegraph](https://cointelegraph.com), [Decrypt](https://decrypt.co), [Bitcoin Magazine](https://bitcoinmagazine.com) and [CryptoSlate](https://cryptoslate.com), each linked to its original publisher

## Disclaimer

This app is for information and education only. Nothing here is financial, investment or trading advice. Crypto prices are highly volatile and you can lose money. AI analysis and alerts may be inaccurate or late. Always do your own research.

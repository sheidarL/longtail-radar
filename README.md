# LongTail Radar

A dashboard for **long-tail Solana tokens**: find them with live CoinGecko data, filter by
tradability (volume + liquidity proxy), see a **transparent risk score** you can recompute by
hand, star a watchlist, and write down *why* in a decision log — before the chart moves.

Built new for the **Superteam × CoinGecko "Long Tail" hackathon** (1–15 Dec 2026).
Vanilla HTML/CSS/JS, no build step, no backend, no dependencies.

> Data by [CoinGecko](https://www.coingecko.com). Not financial advice.

## Run it

Any static server works (a server is recommended so `localStorage` and `fetch` behave
exactly like production):

```bash
cd longtail
python3 -m http.server 8000
# open http://localhost:8000
```

Or deploy the folder as-is to GitHub Pages / Vercel / Netlify / Cloudflare Pages —
`index.html` is the entry point. Opening `index.html` via `file://` also works in most
browsers, but a local server is the supported path.

No API key is required. Optionally paste a CoinGecko Demo/Analyst key in the app
("CoinGecko API key" section): it is kept only in your browser's `localStorage` and sent
as the `x-cg-demo-api-key` header. See `.env.example` — never commit a real key.

## What it does

- **Live Solana-ecosystem universe** — up to 250 tokens by 24h volume from CoinGecko,
  with price, 24h/7d change, 7-day sparkline (canvas, hi-DPI), market cap and volume.
- **Long-tail filters** — market-cap ceiling (default ≤ $250M), minimum 24h volume
  (log slider), minimum liquidity ratio, maximum risk score, search, 7 sort orders,
  stablecoin exclusion, watchlist-only view, CSV export of the filtered set.
- **Transparent risk score (0–100)** — formula printed in the app and below; every row
  expands into a per-ingredient breakdown. No black box.
- **Watchlist** — star any token; persisted in `localStorage`.
- **Decision log** — record Watch / Research / Avoid / Hold with a one-line reason,
  stamped with the token's risk score and price at decision time; exportable as JSON.
  Watchlist changes are auto-logged.
- **Token detail drawer** — big sparkline, stats, risk breakdown, Solana mint address,
  Solscan + CoinGecko links.
- **Read-only Solana wallet connect** — Phantom/`window.solana` public key only.
  The app never requests a signature and never sends a transaction.
- **Honest data states** — a badge always says `LIVE`, `CACHED` or `SAMPLE DATA`.
  Responses are cached 5 minutes to respect rate limits; HTTP 429 is respected
  (no retry hammering) and falls back to cache, then to clearly-labelled sample data
  with a banner. Sample rows carry a `SAMPLE` tag and are never presented as live.

## How CoinGecko API is used

CoinGecko is the data core — remove it and there is no product.

| Endpoint | Used for |
|---|---|
| `GET /api/v3/coins/markets?vs_currency=usd&category=solana-ecosystem&order=volume_desc&per_page=250&page=1&sparkline=true&price_change_percentage=24h,7d` | The whole token universe: price, market cap, 24h volume, 24h/7d change, ATH distance, 7-day sparkline series, icons |
| `GET /api/v3/coins/{id}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false&sparkline=false` | On row click: `platforms.solana` mint address for Solscan links (cached in `localStorage` per token) |

Details:

- Public demo endpoint (`https://api.coingecko.com/api/v3`), keyless by default;
  optional user-supplied key via `x-cg-demo-api-key` header.
- 12s timeout (`AbortController`), one backoff retry for network/5xx failures,
  **no retry on HTTP 429** (rate limit is respected; `Retry-After` is surfaced).
- 5-minute `localStorage` cache; manual Refresh forces a live call.
- Fallback chain: live → last cached snapshot → labelled sample data.
- CoinGecko attribution is shown in the table footer, detail drawer and page footer.

## How Solana is used

- **Universe**: the CoinGecko `solana-ecosystem` category — every token shown is a
  Solana-ecosystem asset.
- **Mint addresses**: resolved per token from CoinGecko `platforms.solana`, shown with
  copy button and a `solscan.io/token/<mint>` link so users can verify the asset on-chain
  before trusting any number.
- **Wallet**: read-only connect via `window.phantom.solana` / `window.solana`
  (`provider.connect()` for the public key only), with account-change/disconnect
  handling, copy-address and `solscan.io/account/<pubkey>` link.
  No signing, no transactions, no custody — by design.
- **Risk framing** is Solana-long-tail specific: thin volume vs. market cap is treated
  as the primary danger (exit liquidity), ahead of volatility.

## Risk score formula

```
risk = 35 × liquidityRisk + 25 × sizeRisk + 25 × volatilityRisk + 15 × drawdownRisk

liquidityRisk  = clamp(1 − log10(vol/mcap × 100 + 1) / 2, 0, 1)
sizeRisk       = clamp(1 − (log10(mcap) − 5) / 4, 0, 1)
volatilityRisk = clamp((|24h %| + |7d %| / 2) / 60, 0, 1)
drawdownRisk   = clamp(|distance from ATH %| / 100, 0, 1)   (0.5 if ATH unknown)
```

0–39 calmer · 40–69 watch · 70–100 hot. "Liquidity" here is a volume/market-cap
**proxy** for tradability, not DEX pool depth — the UI says so wherever it appears.

## What's new (built during the hackathon window, from 1 Dec 2026)

This is a new project written for Long Tail; nothing here is a reskin of a prior entry.
New in this build:

1. The full radar: CoinGecko Solana-ecosystem ingestion with cache/429/sample fallback.
2. The transparent 4-ingredient risk score + per-token breakdown drawer.
3. Liquidity-proxy filtering (volume/market-cap) with a long-tail market-cap ceiling.
4. Decision log with risk/price snapshot at decision time + JSON export.
5. Read-only Solana wallet connect + mint resolution + Solscan deep links.
6. Watchlist persistence, CSV export, canvas sparklines, dark polished UI.

## Screenshots

![LongTail Radar main table](screenshots/main.png)

_Main table with risk bars, captured in the clearly-labelled SAMPLE DATA
fallback state (CoinGecko unreachable from the capture environment) — the
honest-labelling behaviour described above. With network access the badge
reads LIVE and the table fills with live CoinGecko data._

## Files

```
index.html          page structure
styles.css          dark theme, responsive
app.js              all logic (API, risk score, filters, wallet, log) — vanilla JS
.env.example        optional API-key configuration notes (no secrets)
video-script.md     ≤3-minute demo script
submit-checklist.md owner steps to submit (account, API claim, repo, video)
```

## Limitations / honest notes

- Universe is the top 250 Solana-ecosystem tokens by 24h volume; ultra-thin tokens
  below that cut are intentionally out of scope (they would fail the volume filter anyway).
- Liquidity ratio is a proxy; always verify pool depth on-chain.
- Keyless CoinGecko demo limits apply; the cache + optional key mitigate this.

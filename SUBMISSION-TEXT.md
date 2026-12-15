# Long Tail — teks form paste-ready (track: Analytics)

Deadline **16 Des 2026 06:59 WIB**. Klaim Analyst API sudah lewat 13 Des 06:59 WIB —
app jalan keyless (cache 5 mnt + fallback SAMPLE berlabel), itu disengaja dan jujur di README.

## Project name
LongTail Radar

## One-liner / description
A radar for long-tail Solana tokens: live CoinGecko Solana-ecosystem data (top 250 by
volume), tradability filters, a transparent 0–100 risk score you can recompute by hand,
a watchlist, and a decision log that stamps why you watched/passed — before the chart moves.

## Role of the CoinGecko API
CoinGecko is the data core. `GET /coins/markets?category=solana-ecosystem` (250 tokens,
sparkline, 24h/7d change) builds the whole universe; `GET /coins/{id}` resolves each
token's Solana mint (`platforms.solana`) for Solscan verification. 12s timeout, 5-minute
cache, HTTP 429 respected (no retry hammering) with cache → clearly-labelled sample
fallback. Optional user key via `x-cg-demo-api-key`, stored only in the browser.

## How it uses Solana
Every token shown is a Solana-ecosystem asset; mint addresses are resolved and linked to
Solscan so users verify on-chain before trusting a number; read-only Phantom/`window.solana`
wallet connect (public key only — never a signature, never a transaction). Risk framing is
Solana-long-tail specific: thin volume vs market cap (exit liquidity) is the primary danger.

## Links (isi setelah deploy)
- Live demo: <GitHub Pages URL>
- Public GitHub repo: <repo URL>
- Demo video (≤3 min): <YouTube/Loom/X URL>
- X handle: <handle pemilik>

## Draf posting X (build-in-public, tag resmi)
Shipping LongTail Radar for the @coingecko_api × @superteam Long Tail hackathon 🦎
Live CoinGecko Solana-ecosystem data → tradability filters + a transparent risk score
you can recompute by hand + a decision log for every watch/pass. No black box.
Demo: <link> Repo: <link>

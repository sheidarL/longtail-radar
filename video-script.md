# Video demo script — LongTail Radar (≤ 3 minutes)

Target runtime **2:40**. Record screen at 1080p, browser zoom 100%, dark theme.
Before recording: open the app once so data is LIVE (green badge), star 2 tokens and
log 1 decision so the watchlist/log aren't empty. Keep the cursor slow and deliberate.
Upload to YouTube (unlisted is fine if the listing allows) / Loom / X per the track rules.

---

**[0:00–0:15] Hook — main table on screen**
> "Thousands of Solana tokens trade every day, but the long tail is where people get
> stuck — thin volume, no exit. This is LongTail Radar: it finds long-tail Solana
> tokens with live CoinGecko data and scores their risk with a formula you can check."

**[0:15–0:40] Live data + universe**
Point at the LIVE badge, stats row, sparklines.
> "One CoinGecko call pulls up to 250 Solana-ecosystem tokens — price, volume, market
> cap, seven-day sparklines. The badge always tells you if data is live, cached, or
> sample. We cache for five minutes and respect rate limits instead of hammering the API."

**[0:40–1:10] Filters**
Drag min-volume slider up, set market-cap ceiling to ≤ $50M, sort by liquidity.
> "Long tail means small — so I cap market cap, demand real 24-hour volume, and filter
> by liquidity ratio: volume divided by market cap. That's my tradability proxy, and
> the app labels it as a proxy, not pool depth. Stablecoins are excluded by default."

**[1:10–1:40] Risk score + detail drawer**
Click a mid-risk token; show breakdown bars, mint address, Solscan link.
> "Every token gets a risk score from zero to a hundred — liquidity, size, volatility,
> drawdown from all-time high. The exact formula is printed in the app; here's the
> per-ingredient breakdown. And here's the Solana mint, resolved via CoinGecko, with a
> Solscan link so you can verify the asset on-chain before trusting any number."

**[1:40–2:05] Watchlist + decision log**
Star a token, type a one-line reason, log it; show the auto-logged watch entry.
> "Star it to your watchlist — and the decision log asks the only question that matters:
> why? Watch, research, avoid, hold — stamped with the risk score and price right now,
> so future-you can audit past-you. It exports as JSON."

**[2:05–2:25] Wallet (read-only)**
Click Connect, approve in Phantom, show truncated address + Solscan account link.
> "Wallet connect is read-only — public key only. LongTail Radar never asks for a
> signature and never sends a transaction. It's a radar, not a trading bot."

**[2:25–2:40] Honest fallback + close**
(Optional quick cut: SAMPLE DATA banner screenshot.) End on main table.
> "And if CoinGecko rate-limits us, we say so — cached data or clearly-labelled sample
> data, never fake-live numbers. LongTail Radar: CoinGecko data, Solana-native,
> transparent risk. Thanks for watching."

---

## Shot checklist
- [ ] LIVE badge visible in first 15 seconds
- [ ] At least one slider drag + one sort change
- [ ] Detail drawer with risk breakdown + mint + Solscan
- [ ] One decision actually logged on camera
- [ ] Wallet connect (or, if no wallet on the recording machine, show the
      "no wallet found" toast and say the read-only line over it)
- [ ] Total ≤ 3:00 — trim pauses, not features

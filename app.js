"use strict";
/* LongTail Radar — vanilla JS, no build step.
   Data core: CoinGecko public API (demo endpoint).
   Chain: Solana (ecosystem universe, mint addresses, Solscan links,
   read-only wallet connect — never signs or sends a transaction). */

const CG_BASE = "https://api.coingecko.com/api/v3";
const CACHE_KEY = "ltr_cache_v1";
const WATCH_KEY = "ltr_watchlist_v1";
const LOG_KEY = "ltr_decision_log_v1";
const KEY_KEY = "ltr_cg_api_key";
const MINT_KEY = "ltr_mints_v1";
const CACHE_TTL_MS = 5 * 60 * 1000;

const $ = (id) => document.getElementById(id);
const els = {
  badge: $("sourceBadge"), banner: $("sampleBanner"), refresh: $("refreshBtn"),
  walletBtn: $("walletBtn"), walletBar: $("walletBar"),
  statCount: $("statCount"), statUniverse: $("statUniverse"), statLiq: $("statLiq"),
  statRisk: $("statRisk"), statGainers: $("statGainers"), statUpdated: $("statUpdated"),
  search: $("searchInput"), sort: $("sortSelect"), mcap: $("mcapSelect"),
  volRange: $("volRange"), volOut: $("volOut"), liqRange: $("liqRange"), liqOut: $("liqOut"),
  riskRange: $("riskRange"), riskOut: $("riskOut"), watchOnly: $("watchOnly"),
  watchCount: $("watchCount"), excludeStables: $("excludeStables"), reset: $("resetBtn"), exportCsv: $("exportCsvBtn"),
  body: $("tokenBody"), cacheNote: $("cacheNote"),
  apiKeyInput: $("apiKeyInput"), apiKeySave: $("apiKeySave"), apiKeyClear: $("apiKeyClear"),
  logToken: $("logToken"), logVerdict: $("logVerdict"), logNote: $("logNote"),
  logAdd: $("logAddBtn"), logList: $("logList"), logExport: $("logExportBtn"), logClear: $("logClearBtn"),
  overlay: $("detailOverlay"), detailBody: $("detailBody"), detailClose: $("detailClose"),
  toast: $("toast"),
};

let universe = [];          // all tokens loaded (live, cache or sample)
let filtered = [];          // after filters + sort
let source = "loading";     // live | cache | sample
let loadedAt = null;
let selectedId = null;
let walletPubkey = null;

const watchlist = new Set(loadJSON(WATCH_KEY, []));
let decisionLog = loadJSON(LOG_KEY, []);

/* ---------- storage helpers ---------- */
function loadJSON(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; }
  catch { return fallback; }
}
function saveJSON(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } }

function toast(msg) {
  els.toast.textContent = msg;
  els.toast.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { els.toast.hidden = true; }, 4200);
}
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* ---------- formatting ---------- */
function fmtUSD(n) {
  if (!isFinite(n) || n == null) return "–";
  const a = Math.abs(n);
  if (a >= 1e9) return "$" + (n / 1e9).toFixed(2) + "B";
  if (a >= 1e6) return "$" + (n / 1e6).toFixed(2) + "M";
  if (a >= 1e3) return "$" + (n / 1e3).toFixed(1) + "k";
  return "$" + n.toFixed(0);
}
function fmtPrice(n) {
  if (!isFinite(n) || n == null) return "–";
  if (n >= 100) return "$" + n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (n >= 1) return "$" + n.toFixed(3);
  if (n >= 0.01) return "$" + n.toFixed(4);
  if (n > 0) return "$" + n.toPrecision(3);
  return "$0";
}
function fmtPct(n) {
  if (!isFinite(n) || n == null) return "–";
  return (n > 0 ? "+" : "") + n.toFixed(1) + "%";
}
function pctClass(n) { return !isFinite(n) || n == null || Math.abs(n) < 0.05 ? "flat" : n > 0 ? "up" : "down"; }
const clamp01 = (x) => Math.min(1, Math.max(0, x));

/* ---------- transparent risk score (formula shown in the UI) ---------- */
function riskOf(t) {
  const liqRatio = t.marketCap > 0 ? t.volume24h / t.marketCap : 0;
  const liquidity = clamp01(1 - Math.log10(liqRatio * 100 + 1) / 2);
  const size = t.marketCap > 0 ? clamp01(1 - (Math.log10(t.marketCap) - 5) / 4) : 1;
  const volatility = clamp01((Math.abs(t.change24h || 0) + Math.abs(t.change7d || 0) / 2) / 60);
  const drawdown = isFinite(t.athChange) && t.athChange != null
    ? clamp01(Math.abs(t.athChange) / 100) : 0.5;
  const parts = [
    { label: "Liquidity risk", weight: 35, value: liquidity },
    { label: "Size risk", weight: 25, value: size },
    { label: "Volatility risk", weight: 25, value: volatility },
    { label: "Drawdown risk", weight: 15, value: drawdown },
  ];
  const score = Math.round(parts.reduce((s, p) => s + p.weight * p.value, 0));
  return { score, parts, liqRatio };
}
function riskColor(score) { return score < 40 ? "var(--green)" : score < 70 ? "var(--amber)" : "var(--red)"; }
function riskPill(score) {
  return score < 40 ? '<span class="pill pill-low">calmer</span>'
    : score < 70 ? '<span class="pill pill-mid">watch</span>'
    : '<span class="pill pill-high">hot</span>';
}

/* ---------- CoinGecko API ---------- */
function cgHeaders() {
  const key = (localStorage.getItem(KEY_KEY) || "").trim();
  return key ? { "x-cg-demo-api-key": key } : {};
}
async function cgFetch(path) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(CG_BASE + path, { headers: cgHeaders(), signal: ctrl.signal });
    if (res.status === 429) {
      const retry = res.headers.get("retry-after");
      const err = new Error("CoinGecko rate limit (HTTP 429)" + (retry ? ` — retry after ${retry}s` : ""));
      err.rateLimited = true;
      throw err;
    }
    if (!res.ok) throw new Error("CoinGecko HTTP " + res.status);
    return await res.json();
  } finally { clearTimeout(timer); }
}
function normalize(raw, isSample) {
  return {
    id: raw.id, symbol: (raw.symbol || "").toUpperCase(), name: raw.name || raw.id,
    image: raw.image || "", price: raw.current_price, marketCap: raw.market_cap || 0,
    volume24h: raw.total_volume || 0,
    change24h: raw.price_change_percentage_24h_in_currency != null
      ? raw.price_change_percentage_24h_in_currency : raw.price_change_percentage_24h,
    change7d: raw.price_change_percentage_7d_in_currency,
    athChange: raw.ath_change_percentage,
    spark: (raw.sparkline_in_7d && raw.sparkline_in_7d.price) || raw.spark || [],
    sample: !!isSample,
  };
}
async function loadData(force) {
  els.refresh.disabled = true;
  setBadge("loading", "● Loading…");
  const cached = loadJSON(CACHE_KEY, null);
  if (!force && cached && Date.now() - cached.ts < CACHE_TTL_MS && cached.tokens.length) {
    universe = cached.tokens; source = "cache"; loadedAt = cached.ts;
    finishLoad("Showing cached CoinGecko data (<5 min old) to respect rate limits. Refresh forces a live call.");
    els.refresh.disabled = false;
    return;
  }
  const path = "/coins/markets?vs_currency=usd&category=solana-ecosystem&order=volume_desc"
    + "&per_page=250&page=1&sparkline=true&price_change_percentage=24h,7d";
  try {
    let rows;
    try { rows = await cgFetch(path); }
    catch (e) {
      if (e.rateLimited) throw e;               // respect 429 — do not hammer
      await new Promise((r) => setTimeout(r, 2500));  // one backoff retry for network/5xx
      rows = await cgFetch(path);
    }
    if (!Array.isArray(rows) || !rows.length) throw new Error("CoinGecko returned no tokens");
    universe = rows.map((r) => normalize(r, false));
    source = "live"; loadedAt = Date.now();
    saveJSON(CACHE_KEY, { ts: loadedAt, tokens: universe });
    finishLoad("Live CoinGecko data, cached locally for 5 minutes.");
  } catch (e) {
    console.warn("[LongTail Radar] CoinGecko load failed:", e);
    if (cached && cached.tokens.length) {
      universe = cached.tokens; source = "cache"; loadedAt = cached.ts;
      finishLoad("Live call failed (" + e.message + ") — showing the last cached CoinGecko snapshot instead.");
      toast("CoinGecko unreachable — showing cached data. " + e.message);
    } else {
      universe = sampleTokens(); source = "sample"; loadedAt = Date.now();
      finishLoad("Live call failed (" + e.message + ") — SAMPLE data shown, clearly labelled.");
      toast("CoinGecko unreachable — SAMPLE data shown (not live prices).");
    }
  } finally { els.refresh.disabled = false; }
}
function setBadge(kind, text) {
  els.badge.className = "badge badge-" + kind;
  els.badge.textContent = text;
}
function finishLoad(note) {
  els.banner.hidden = source !== "sample";
  if (source === "live") setBadge("live", "● LIVE · CoinGecko");
  else if (source === "cache") setBadge("cache", "● CACHED · CoinGecko");
  else setBadge("sample", "● SAMPLE DATA");
  els.cacheNote.textContent = note;
  els.statUpdated.textContent = "updated " + new Date(loadedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  fillLogTokens();
  applyFilters();
}

/* ---------- sample fallback (illustrative only, always labelled) ---------- */
function seededSpark(seed, endPrice, driftPct) {
  let s = seed;
  const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const pts = []; let p = endPrice / (1 + driftPct / 100);
  for (let i = 0; i < 56; i++) { p *= 1 + (rnd() - 0.485) * 0.035; pts.push(p); }
  const k = endPrice / pts[pts.length - 1];
  return pts.map((x) => x * k);
}
function sampleTokens() {
  // [id, symbol, name, price, mcap, volume, 24h%, 7d%, athChange%]
  const rows = [
    ["orca", "ORCA", "Orca", 2.41, 132e6, 9.8e6, 4.2, 11.5, -88],
    ["raydium", "RAY", "Raydium", 1.86, 486e6, 38e6, 2.1, 6.4, -86],
    ["bonk", "BONK", "Bonk", 0.0000214, 1.72e9, 210e6, -3.4, 18.2, -71],
    ["kamino", "KMNO", "Kamino", 0.082, 41e6, 3.1e6, 1.8, -4.6, -92],
    ["drift-protocol", "DRIFT", "Drift Protocol", 0.214, 96e6, 7.4e6, -1.2, 9.1, -93],
    ["meteora", "MET", "Meteora", 0.318, 154e6, 12.6e6, 5.6, 14.8, -64],
    ["marinade", "MNDE", "Marinade", 0.118, 58e6, 1.9e6, 0.6, 2.3, -95],
    ["helium", "HNT", "Helium", 2.87, 512e6, 8.2e6, -0.8, -3.9, -94],
    ["pyth-network", "PYTH", "Pyth Network", 0.094, 438e6, 26e6, 3.3, 7.7, -91],
    ["wormhole", "W", "Wormhole", 0.041, 196e6, 15e6, -2.6, -8.4, -97],
    ["tensor", "TNSR", "Tensor", 0.112, 54e6, 2.4e6, 6.9, 21.3, -96],
    ["nosana", "NOS", "Nosana", 0.386, 27e6, 1.1e6, -4.1, -12.6, -94],
    ["grass", "GRASS", "Grass", 0.512, 138e6, 11.3e6, 2.9, 5.2, -86],
    ["parcl", "PRCL", "Parcl", 0.058, 18e6, 0.62e6, -6.2, -18.9, -97],
    ["jito-governance-token", "JTO", "Jito", 1.42, 512e6, 19e6, 1.4, 4.8, -76],
    ["solayer", "LAYER", "Solayer", 0.164, 34e6, 2.8e6, 8.4, 26.5, -71],
  ];
  return rows.map((r, i) => normalize({
    id: r[0], symbol: r[1], name: r[2], current_price: r[3], market_cap: r[4],
    total_volume: r[5], price_change_percentage_24h: r[6],
    price_change_percentage_7d_in_currency: r[7], ath_change_percentage: r[8],
    spark: seededSpark(1234 + i * 777, r[3], r[7]),
  }, true));
}

/* ---------- filters / sorting / rendering ---------- */
function minVolume() {
  const v = Number(els.volRange.value);
  return v === 0 ? 0 : Math.round(Math.pow(10, 3 + (v / 100) * 4)); // $1k → $10M, log scale
}
function syncFilterLabels() {
  els.volOut.textContent = fmtUSD(minVolume());
  els.liqOut.textContent = Number(els.liqRange.value).toFixed(1) + "%";
  els.riskOut.textContent = els.riskRange.value;
  els.watchCount.textContent = watchlist.size;
}
function applyFilters() {
  syncFilterLabels();
  const q = els.search.value.trim().toLowerCase();
  const mcapCap = Number(els.mcap.value);
  const volMin = minVolume();
  const liqMin = Number(els.liqRange.value) / 100;
  const riskMax = Number(els.riskRange.value);
  const STABLES = new Set(["USDT","USDC","DAI","USDS","PYUSD","USDG","FDUSD","TUSD","USDE","USDY","UXD","USDH","PAI","CASH","USX"]);
  filtered = universe
    .map((t) => ({ ...t, risk: riskOf(t) }))
    .filter((t) =>
      (!els.excludeStables.checked || !STABLES.has(t.symbol)) &&
      (!q || t.name.toLowerCase().includes(q) || t.symbol.toLowerCase().includes(q)) &&
      t.marketCap <= mcapCap &&
      t.volume24h >= volMin &&
      t.risk.liqRatio >= liqMin &&
      t.risk.score <= riskMax &&
      (!els.watchOnly.checked || watchlist.has(t.id)));
  const by = {
    volume: (a, b) => b.volume24h - a.volume24h,
    liquidity: (a, b) => b.risk.liqRatio - a.risk.liqRatio,
    riskAsc: (a, b) => a.risk.score - b.risk.score,
    riskDesc: (a, b) => b.risk.score - a.risk.score,
    mcapAsc: (a, b) => a.marketCap - b.marketCap,
    change24: (a, b) => (b.change24h || 0) - (a.change24h || 0),
    change7: (a, b) => (b.change7d || 0) - (a.change7d || 0),
  }[els.sort.value] || (() => 0);
  filtered.sort(by);
  renderTable();
  renderStats();
}
function renderStats() {
  els.statCount.textContent = filtered.length;
  els.statUniverse.textContent = "of " + universe.length + " Solana-ecosystem tokens";
  if (!filtered.length) { els.statLiq.textContent = els.statRisk.textContent = els.statGainers.textContent = "–"; return; }
  const ratios = filtered.map((t) => t.risk.liqRatio).sort((a, b) => a - b);
  const median = ratios[Math.floor(ratios.length / 2)];
  els.statLiq.textContent = (median * 100).toFixed(1) + "%";
  els.statRisk.textContent = Math.round(filtered.reduce((s, t) => s + t.risk.score, 0) / filtered.length);
  els.statGainers.textContent = filtered.filter((t) => (t.change24h || 0) > 0).length + " / " + filtered.length;
}
function renderTable() {
  if (!filtered.length) {
    els.body.innerHTML = '<tr><td colspan="11" class="empty">No tokens pass these filters. '
      + 'Loosen the volume / liquidity / risk sliders or raise the market-cap ceiling.</td></tr>';
    return;
  }
  els.body.innerHTML = filtered.map((t, i) => `
    <tr data-id="${esc(t.id)}" tabindex="0" aria-label="${esc(t.name)} details">
      <td><button class="star ${watchlist.has(t.id) ? "on" : ""}" data-star="${esc(t.id)}"
        title="${watchlist.has(t.id) ? "Remove from" : "Add to"} watchlist" aria-label="Toggle watchlist">${watchlist.has(t.id) ? "★" : "☆"}</button></td>
      <td class="flat">${i + 1}</td>
      <td><div class="token-cell">
        ${t.image ? `<img src="${esc(t.image)}" alt="" loading="lazy" onerror="this.remove()">` : ""}
        <div><strong>${esc(t.name)}</strong>${t.sample ? '<span class="sample-tag">SAMPLE</span>' : ""}
        <div class="sym">${esc(t.symbol)} · Solana</div></div>
      </div></td>
      <td class="num"><strong>${fmtPrice(t.price)}</strong></td>
      <td class="num ${pctClass(t.change24h)}">${fmtPct(t.change24h)}</td>
      <td class="num ${pctClass(t.change7d)}">${fmtPct(t.change7d)}</td>
      <td><canvas class="spark" data-spark="${esc(t.id)}" width="132" height="38" aria-hidden="true"></canvas></td>
      <td class="num">${fmtUSD(t.marketCap)}</td>
      <td class="num">${fmtUSD(t.volume24h)}</td>
      <td class="num">${(t.risk.liqRatio * 100).toFixed(1)}%</td>
      <td><div class="risk"><span class="risk-num" style="color:${riskColor(t.risk.score)}">${t.risk.score}</span>
        <div class="risk-bar"><div class="risk-fill" style="width:${t.risk.score}%;background:${riskColor(t.risk.score)}"></div></div>
        ${riskPill(t.risk.score)}</div></td>
    </tr>`).join("");
  document.querySelectorAll("canvas[data-spark]").forEach((c) => {
    const t = filtered.find((x) => x.id === c.dataset.spark);
    if (t) drawSpark(c, t.spark, (t.change7d || 0) >= 0);
  });
}
function drawSpark(canvas, data, up) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  if (!data || data.length < 2) {
    ctx.fillStyle = "#93a3c4"; ctx.font = "11px sans-serif"; ctx.fillText("no sparkline", 4, h / 2 + 4);
    return;
  }
  const min = Math.min(...data), max = Math.max(...data), span = max - min || 1;
  const x = (i) => 2 + (i / (data.length - 1)) * (w - 4);
  const y = (v) => 3 + (1 - (v - min) / span) * (h - 6);
  const color = up ? "#14f195" : "#ff5c7a";
  ctx.beginPath();
  data.forEach((v, i) => (i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v))));
  ctx.strokeStyle = color; ctx.lineWidth = 1.8; ctx.lineJoin = "round"; ctx.stroke();
  ctx.lineTo(x(data.length - 1), h); ctx.lineTo(x(0), h); ctx.closePath();
  ctx.fillStyle = up ? "rgba(20,241,149,.14)" : "rgba(255,92,122,.14)"; ctx.fill();
  ctx.beginPath();
  ctx.arc(x(data.length - 1), y(data[data.length - 1]), 2.6, 0, Math.PI * 2);
  ctx.fillStyle = color; ctx.fill();
}

/* ---------- watchlist + decision log ---------- */
function toggleWatch(id) {
  const t = universe.find((x) => x.id === id);
  const adding = !watchlist.has(id);
  if (adding) watchlist.add(id); else watchlist.delete(id);
  saveJSON(WATCH_KEY, [...watchlist]);
  addLog(adding ? "WATCH" : "HOLD", t,
    adding ? "Added to watchlist from the radar table." : "Removed from watchlist.", true);
  applyFilters();
  if (selectedId === id && !els.overlay.hidden) openDetail(id);
}
function addLog(verdict, token, note, auto) {
  decisionLog.unshift({
    ts: new Date().toISOString(), verdict,
    tokenId: token ? token.id : null,
    token: token ? `${token.name} (${token.symbol})` : "—",
    risk: token ? riskOf(token).score : null,
    price: token ? token.price : null,
    note: note || "", auto: !!auto, dataSource: source,
  });
  decisionLog = decisionLog.slice(0, 200);
  saveJSON(LOG_KEY, decisionLog);
  renderLog();
}
function renderLog() {
  if (!decisionLog.length) {
    els.logList.innerHTML = '<li class="log-empty">No decisions logged yet. Star a token or log one above — future you will thank present you.</li>';
    return;
  }
  const icon = { WATCH: "👀", RESEARCH: "🔎", AVOID: "🚫", HOLD: "✋" };
  els.logList.innerHTML = decisionLog.map((e) => `
    <li><strong>${icon[e.verdict] || "•"} ${esc(e.verdict)}</strong> · ${esc(e.token)}
      ${e.risk != null ? `· risk ${e.risk}` : ""}${e.price != null ? ` · ${fmtPrice(e.price)}` : ""}
      ${e.auto ? '<span class="flat">(auto)</span>' : ""}
      <div>${esc(e.note)}</div>
      <time>${new Date(e.ts).toLocaleString()} · data: ${esc(e.dataSource || "?")}</time></li>`).join("");
}
function fillLogTokens() {
  const prev = els.logToken.value;
  els.logToken.innerHTML = universe.slice()
    .sort((a, b) => b.volume24h - a.volume24h)
    .map((t) => `<option value="${esc(t.id)}">${esc(t.name)} (${esc(t.symbol)})</option>`).join("");
  if (prev && universe.some((t) => t.id === prev)) els.logToken.value = prev;
}

/* ---------- detail drawer (incl. Solana mint via CoinGecko) ---------- */
async function fetchMint(id) {
  const mints = loadJSON(MINT_KEY, {});
  if (mints[id]) return mints[id];
  const data = await cgFetch(`/coins/${encodeURIComponent(id)}?localization=false&tickers=false`
    + "&market_data=false&community_data=false&developer_data=false&sparkline=false");
  const mint = data && data.platforms && data.platforms.solana;
  if (mint) { mints[id] = mint; saveJSON(MINT_KEY, mints); }
  return mint || null;
}
function openDetail(id) {
  const t = filtered.find((x) => x.id === id) || universe.find((x) => x.id === id);
  if (!t) return;
  selectedId = id;
  const risk = t.risk || riskOf(t);
  els.detailBody.innerHTML = `
    <h2 id="detailTitle">${esc(t.name)} <span class="flat">${esc(t.symbol)}</span>${t.sample ? '<span class="sample-tag">SAMPLE</span>' : ""}</h2>
    <p class="sub">Solana ecosystem · data by CoinGecko (${esc(source)})</p>
    <canvas id="detailSpark" width="430" height="110"></canvas>
    <div class="kv">
      <div><span>Price</span><strong>${fmtPrice(t.price)}</strong></div>
      <div><span>Risk score</span><strong style="color:${riskColor(risk.score)}">${risk.score} / 100</strong> ${riskPill(risk.score)}</div>
      <div><span>Market cap</span><strong>${fmtUSD(t.marketCap)}</strong></div>
      <div><span>24h volume</span><strong>${fmtUSD(t.volume24h)}</strong></div>
      <div><span>Liquidity* (vol÷mcap)</span><strong>${(risk.liqRatio * 100).toFixed(2)}%</strong></div>
      <div><span>Change 24h / 7d</span><strong class="${pctClass(t.change24h)}">${fmtPct(t.change24h)}</strong> / <strong class="${pctClass(t.change7d)}">${fmtPct(t.change7d)}</strong></div>
    </div>
    <h3>Risk breakdown</h3>
    <div class="breakdown">
      ${risk.parts.map((p) => `
        <div class="row"><span>${esc(p.label)}</span>
          <div class="risk-bar"><div class="risk-fill" style="width:${Math.round(p.value * 100)}%;background:${riskColor(p.value * 100)}"></div></div>
          <span class="num">${(p.weight * p.value).toFixed(1)} / ${p.weight} pts</span></div>`).join("")}
    </div>
    <h3>Solana mint address</h3>
    <div class="mint" id="mintBox">Looking up mint via CoinGecko <code>/coins/${esc(t.id)}</code> …</div>
    <div class="actions">
      <button class="btn btn-sm" id="detailWatch" type="button">${watchlist.has(t.id) ? "★ Watching — click to remove" : "☆ Add to watchlist"}</button>
      <button class="btn btn-sm" id="detailLog" type="button">Log a decision</button>
      <a class="btn btn-sm" href="https://www.coingecko.com/en/coins/${encodeURIComponent(t.id)}" target="_blank" rel="noopener">CoinGecko ↗</a>
      <span id="solscanSlot"></span>
    </div>
    <p class="fineprint">*Liquidity is a volume/market-cap proxy, not DEX pool depth. Check the mint on Solscan
    and real pool depth before any trade. Not financial advice.</p>`;
  els.overlay.hidden = false;
  drawSpark($("detailSpark"), t.spark, (t.change7d || 0) >= 0);
  $("detailWatch").addEventListener("click", () => toggleWatch(t.id));
  $("detailLog").addEventListener("click", () => {
    els.logToken.value = t.id;
    closeDetail();
    els.logNote.focus();
    els.logNote.scrollIntoView({ behavior: "smooth", block: "center" });
  });
  fetchMint(t.id).then((mint) => {
    const box = $("mintBox"); if (!box || selectedId !== id) return;
    if (mint) {
      box.innerHTML = `${esc(mint)} <button class="btn btn-ghost btn-sm" id="copyMint" type="button">Copy</button>`;
      $("solscanSlot").innerHTML =
        `<a class="btn btn-sm" href="https://solscan.io/token/${encodeURIComponent(mint)}" target="_blank" rel="noopener">Solscan ↗</a>`;
      $("copyMint").addEventListener("click", () => copyText(mint, "Mint address copied."));
    } else {
      box.textContent = "No Solana mint listed for this asset on CoinGecko (it may be wrapped/bridged or listed under another platform).";
    }
  }).catch((e) => {
    const box = $("mintBox"); if (!box || selectedId !== id) return;
    box.textContent = "Mint lookup failed (" + e.message + "). The token data above is unaffected — try again after the rate-limit window.";
  });
}
function closeDetail() { els.overlay.hidden = true; selectedId = null; }
async function copyText(text, okMsg) {
  try { await navigator.clipboard.writeText(text); toast(okMsg); }
  catch { toast("Copy failed — select and copy manually: " + text); }
}

/* ---------- Solana wallet (read-only) ---------- */
function solanaProvider() {
  if (window.phantom && window.phantom.solana) return window.phantom.solana;
  if (window.solana) return window.solana;
  return null;
}
function renderWallet() {
  if (walletPubkey) {
    els.walletBtn.textContent = "◉ " + walletPubkey.slice(0, 4) + "…" + walletPubkey.slice(-4);
    els.walletBtn.classList.add("connected");
    els.walletBar.hidden = false;
    els.walletBar.innerHTML = `
      <span><strong>Solana wallet connected (read-only):</strong> <code>${esc(walletPubkey)}</code></span>
      <button class="btn btn-ghost btn-sm" id="copyWallet" type="button">Copy address</button>
      <a class="btn btn-ghost btn-sm" href="https://solscan.io/account/${encodeURIComponent(walletPubkey)}" target="_blank" rel="noopener">View on Solscan ↗</a>
      <button class="btn btn-ghost btn-sm" id="disconnectWallet" type="button">Disconnect</button>
      <span class="flat">This app never requests a signature or sends a transaction.</span>`;
    $("copyWallet").addEventListener("click", () => copyText(walletPubkey, "Wallet address copied."));
    $("disconnectWallet").addEventListener("click", disconnectWallet);
  } else {
    els.walletBtn.textContent = "Connect Solana wallet";
    els.walletBtn.classList.remove("connected");
    els.walletBar.hidden = true;
    els.walletBar.innerHTML = "";
  }
}
async function connectWallet() {
  const provider = solanaProvider();
  if (!provider) {
    toast("No Solana wallet found in this browser. Install Phantom (phantom.app) or open this page in a wallet browser — everything else works without a wallet.");
    return;
  }
  try {
    els.walletBtn.disabled = true;
    const res = await provider.connect();   // read-only: public key only, no signing
    walletPubkey = (res && res.publicKey ? res.publicKey : provider.publicKey).toString();
    renderWallet();
    toast("Wallet connected read-only. No transaction will ever be requested by this app.");
    if (provider.on) {
      provider.on("accountChanged", (pk) => { walletPubkey = pk ? pk.toString() : null; renderWallet(); });
      provider.on("disconnect", () => { walletPubkey = null; renderWallet(); });
    }
  } catch (e) {
    toast("Wallet connection cancelled or failed: " + (e && e.message ? e.message : e));
  } finally { els.walletBtn.disabled = false; }
}
async function disconnectWallet() {
  const provider = solanaProvider();
  try { if (provider && provider.disconnect) await provider.disconnect(); } catch { /* already gone */ }
  walletPubkey = null;
  renderWallet();
}

/* ---------- export ---------- */
function exportCSV() {
  if (!filtered.length) { toast("Nothing to export — no tokens pass the current filters."); return; }
  const head = "rank,id,symbol,name,price_usd,change_24h_pct,change_7d_pct,market_cap_usd,volume_24h_usd,liquidity_ratio_pct,risk_score,data_source\n";
  const rows = filtered.map((t, i) => [i + 1, t.id, t.symbol, `"${String(t.name).replace(/"/g, '""')}"`,
    t.price, t.change24h, t.change7d, t.marketCap, t.volume24h,
    (t.risk.liqRatio * 100).toFixed(3), t.risk.score, source].join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([head + rows], { type: "text/csv" }));
  a.download = "longtail-radar-" + new Date().toISOString().slice(0, 10) + ".csv";
  a.click();
  URL.revokeObjectURL(a.href);
  toast("CSV exported (" + filtered.length + " tokens, source: " + source + ").");
}

/* ---------- wiring ---------- */
[els.search, els.sort, els.mcap, els.volRange, els.liqRange, els.riskRange, els.watchOnly, els.excludeStables]
  .forEach((el) => el.addEventListener("input", applyFilters));
els.reset.addEventListener("click", () => {
  els.search.value = ""; els.sort.value = "volume"; els.mcap.value = "250000000";
  els.volRange.value = 42; els.liqRange.value = 0.5; els.riskRange.value = 100;
  els.watchOnly.checked = false; els.excludeStables.checked = true;
  applyFilters();
  toast("Filters reset to the long-tail default view.");
});
els.refresh.addEventListener("click", () => loadData(true));
els.walletBtn.addEventListener("click", () => (walletPubkey ? disconnectWallet() : connectWallet()));
els.exportCsv.addEventListener("click", exportCSV);
els.body.addEventListener("click", (e) => {
  const star = e.target.closest("[data-star]");
  if (star) { e.stopPropagation(); toggleWatch(star.dataset.star); return; }
  const row = e.target.closest("tr[data-id]");
  if (row) openDetail(row.dataset.id);
});
els.body.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches("tr[data-id]")) {
    e.preventDefault(); openDetail(e.target.dataset.id);
  }
});
els.detailClose.addEventListener("click", closeDetail);
els.overlay.addEventListener("click", (e) => { if (e.target === els.overlay) closeDetail(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeDetail(); });

els.logAdd.addEventListener("click", () => {
  const t = universe.find((x) => x.id === els.logToken.value);
  const note = els.logNote.value.trim();
  if (!t) { toast("Pick a token first."); return; }
  if (!note) { toast("Write the reason in one line — that is the whole point of the log."); els.logNote.focus(); return; }
  addLog(els.logVerdict.value, t, note, false);
  els.logNote.value = "";
  toast("Decision logged for " + t.name + ".");
});
els.logNote.addEventListener("keydown", (e) => { if (e.key === "Enter") els.logAdd.click(); });
els.logExport.addEventListener("click", () =>
  copyText(JSON.stringify(decisionLog, null, 2), "Decision log JSON copied (" + decisionLog.length + " entries)."));
els.logClear.addEventListener("click", () => {
  if (!decisionLog.length) { toast("Decision log is already empty."); return; }
  if (!confirm("Clear all " + decisionLog.length + " decision-log entries? This cannot be undone.")) return;
  decisionLog = []; saveJSON(LOG_KEY, decisionLog); renderLog();
  toast("Decision log cleared.");
});

els.apiKeyInput.value = localStorage.getItem(KEY_KEY) || "";
els.apiKeySave.addEventListener("click", () => {
  const k = els.apiKeyInput.value.trim();
  if (k) localStorage.setItem(KEY_KEY, k); else localStorage.removeItem(KEY_KEY);
  toast(k ? "API key saved in this browser only. Reloading live data…" : "API key cleared. Reloading keyless…");
  loadData(true);
});
els.apiKeyClear.addEventListener("click", () => {
  els.apiKeyInput.value = ""; localStorage.removeItem(KEY_KEY);
  toast("API key cleared from this browser.");
});

/* ---------- boot ---------- */
renderLog();
renderWallet();
syncFilterLabels();
loadData(false);

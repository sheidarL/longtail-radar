# Submit checklist — Long Tail (Superteam × CoinGecko)

**Deadline: Rabu 16 Des 2026 06:59 WIB** (15 Des 23:59 UTC).
Hadiah: USDC hanya juara 1–3 per track ($3.000 / $2.000 / $1.250); juara 4–5 hanya plan API.
Satu proyek = satu track (pilih track Analytics / Trading yang paling cocok di listing resmi).
Aturan pemilik: gratis saja, tanpa referral code. Agent TIDAK membuat akun / submit / klaim —
semua langkah di bawah butuh pemilik.

## ⚠️ Klaim Analyst API — SUDAH LEWAT 13 Des 2026 06:59 WIB (app keyless aman, jangan dikejar)
- [x] **Klaim Analyst API gratis** (lewat; lanjut keyless) (berlaku s.d. 31 Des) lewat form resmi di listing Long Tail.
      Form tutup 12 Des 23:59 UTC = **13 Des 06:59 WIB**. Lewat itu app tetap jalan keyless
      (demo endpoint + cache), tapi rate limit lebih ketat saat juri mencoba.
- [ ] Kalau dapat API key: tempel di app (bagian "CoinGecko API key") untuk tes, dan
      **jangan** commit key ke repo. Key hanya di browser / `.env` lokal (lihat `.env.example`).

## Akun & listing
- [ ] Akun Superteam (superteam.fun) — daftar/login sendiri; username bounty: **sheidarL**
      (kalau sudah dipakai, kabari dulu, jangan asal ganti).
- [ ] Buka listing track yang dipilih, baca ulang syarat live (field form bisa berubah):
      https://superteam.fun/earn/hackathon/long-tail
- [ ] Catat nama X tim untuk form (build-in-public dianjurkan, bukan posting wajib terpisah).

## Repo publik GitHub
- [ ] Buat repo publik baru, push isi folder ini (`index.html`, `styles.css`, `app.js`,
      `README.md`, `.env.example`, `LICENSE`, `video-script.md`, `submit-checklist.md`).
- [ ] Pastikan tidak ada API key / secret di repo (`grep -ri "CG-" .` harus bersih).
- [ ] README sudah memuat "How CoinGecko API is used" + "How Solana is used" +
      fitur baru dari 1 Des + atribusi CoinGecko. ✔ (sudah ditulis)
- [ ] Tambahkan 2–4 screenshot/GIF ke README (daftar shot ada di README bagian Screenshots).
- [ ] (Disarankan) Aktifkan GitHub Pages dari repo yang sama = live demo link gratis.

## Live demo
- [ ] Deploy statis (GitHub Pages / Vercel / Netlify) dan buka dari HP + browser bersih:
      badge LIVE muncul, tabel terisi, filter jalan, klik row membuka drawer + mint.
- [ ] Tes tanpa wallet: tombol connect menampilkan pesan install Phantom, app tetap jalan.
- [ ] Tes rate-limit: refresh berkali-kali → badge CACHED/SAMPLE + banner, bukan error kosong.

## Video ≤ 3 menit
- [ ] Rekam mengikuti `video-script.md` (target 2:40), upload YouTube/Loom/X.
- [ ] Pastikan badge LIVE terlihat di 15 detik pertama.

## Submit (sebelum 16 Des 06:59 WIB — jangan mepet)
- [ ] Isi form: live demo link, repo GitHub publik, video link, deskripsi singkat,
      nama X tim bila diminta.
- [ ] Screenshot halaman konfirmasi submit + catat jamnya.
- [ ] Kabari Muse: sudah submit track apa, jam berapa — biar dicatat di progress log.

## Catatan jujur untuk juri (sudah di README)
- Liquidity = proxy volume/market-cap, bukan kedalaman pool DEX.
- Universe = top-250 Solana-ecosystem by volume dari CoinGecko.
- Wallet read-only: tanpa signature/transaksi.

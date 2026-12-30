# Audit Tracking Harga & Stok 29 Brand Resmi — SaranSepatu

Dokumen ini merangkum hasil audit empiris (Desember 2026) terhadap **29 website resmi brand / distributor di Indonesia** untuk memantau **harga real (IDR)** dan **status stok** secara legal, sopan (mematuhi `robots.txt`), dan gratis lewat GitHub Actions.

---

## Ringkasan 3 Tier Sumber Data

### Tier 1 — Public JSON / GraphQL API (Otomatis Harian via GitHub Actions)
Endpoint publik bersih, mata uang IDR, menampilkan status stok per ukuran/SKU, dan tidak diblokir `robots.txt`:

| Brand | Jumlah Model | Sumber & Platform | Catatan |
|---|---:|---|---|
| **910 Nineten** | 18 | `910.id/products.json` (Shopify) | Harga + stok per ukuran/warna lengkap |
| **Mills** | 16 | `mills.co.id/products.json` (Shopify) | Harga diskon + `compare_at_price` + stok per ukuran |
| **League** | 3 | `league-world.com/products.json` (Shopify) | Harga + stok per ukuran |
| **Skechers** | 3 | `www.skechers.id/products.json` (Shopify) | Katalog sangat besar (2.500+ SKU); filter ketat anti-non-lari |
| **Reebok** | 2 | `www.reebok.id/products.json` (Shopify) | Hanya cocokkan SKU yang persis ada di stok ID |
| **Spotec** | 2 | `www.spotec.co.id/products.json` (Shopify) | Harga + stok per ukuran |
| **New Balance** | 6 | `www.newbalance.co.id/graphql` (Magento) | `final_price`, `regular_price`, `stock_status` |
| **Specs** | 4 | `www.fisik.id/graphql` (Magento · Distributor Resmi) | Cakupan luas untuk seri lari Specs Indonesia |
| **Mizuno** | 2 | `www.fisik.id/graphql` (Magento · Distributor Resmi) | `mizuno.id` masih *coming soon*, dipantau via Fisik Sport |

**Total Tier 1:** **9 brand · 56 model**

---

### Tier 2 — Public `schema.org/Product` JSON-LD / SSR HTML (Butuh URL Produk per SKU)
Data harga & stok terbuka di HTML halaman produk publik (tanpa anti-bot), namun perlu daftar URL langsung per model di `scripts/tracker-sources.json`:

| Brand | Jumlah Model | Website & Platform | Status |
|---|---:|---|---|
| **Ardiles** | 7 | `www.ardiles.co.id` (Plugo/Sirclo) | JSON-LD `Product` + `Offer` per ukuran (`InStock`) |
| **Kanky** | 5 | `www.kanky.com` (Plugo/Sirclo) | JSON-LD `Product` + `Offer` per ukuran (`InStock`) |
| **Brodo** | 2 | `www.bro.do` (Plugo/Sirclo) | Perlu mapping URL produk langsung |
| **Nike** | 11 | `www.nike.com/id/` (Next.js SSR) | Butuh URL spesifik per SKU |
| **Kiprun** | 4 | `www.decathlon.co.id` (Next.js SSR) | Butuh URL spesifik per SKU |
| **Ortuseight** | 9 | `ortuseight.com` (Custom/Magento, GraphQL 405) | Butuh parser halaman produk |
| **Puma** | 4 | `id.puma.com` (SSR) | Butuh URL spesifik per SKU |
| **Unerd** | 4 | `www.unerd.co.id` (HTML publik; `/api/` dilarang `robots.txt`) | Jangan sentuh `/api/`; hanya HTML publik bila dipetakan |

**Total Tier 2:** **8 brand · 46 model** *(10 URL produk terverifikasi — 5 Kanky, 3 Ardiles, 2 Brodo — sudah dipetakan di `scripts/tracker-sources.json` dan ikut dipantau otomatis oleh `scripts/track-prices.mjs`.)*

---

### Tier 3 — WAF / Anti-Bot / Non-IDR / JS-Only (Pantau via Google Sheet & Shopee Affiliate Open API)
Tidak di-scrape secara paksa. Dipantau melalui **Google Sheet kurasi Top 30–50 sepatu** dan nanti otomatis penuh begitu akses **Shopee Affiliate Open API** aktif:

| Brand | Jumlah Model | Alasan Masuk Tier 3 |
|---|---:|---|
| **ASICS** | 10 | `robots.txt` melarang `/graphql` dan `/api/` (kita patuhi penuh) |
| **Hoka** | 9 | `hoka.com/en/id/` timeout / 410 dari server luar |
| **Adidas** | 9 | `adidas.co.id` HTTP 403 |
| **Anta** | 3 | `id.anta.com` dilindungi Cloudflare (403) |
| **361 Degrees** | 3 | `361sport.com` hanya menampilkan USD; versi ID ada di Shopee Mall |
| **On** | 3 | `on.com/en-id/` berbasis JS client-side |
| **Astec** | 2 | `planetsports.asia` HTTP 418 |
| **Brooks** | 2 | Tidak ada toko resmi `.co.id` langsung (link diarahkan ke Sport Station Shopee) |
| **Salomon** | 2 | `id.salomon.com` dilindungi Cloudflare (403) |
| **Saucony** | 4 | `saucony.co.id` timeout |
| **Under Armour** | 2 | `underarmour.co.id` timeout |
| **Eagle** | 1 | `eagle.co.id` berbasis JS / perlindungan respons |

**Total Tier 3:** **12 brand · 50 model**

---

## Cara Kerja Multi-Source Price Tracker

Semua sumber data bermuara ke satu file riwayat harga tunggal:
`src/data/categories/running/price-snapshots.json`

Prioritas sumber jika dalam tanggal yang sama ada lebih dari 1 snapshot:
`shopee_api` > `shopee_manual` > `official_web`

### 1. Jalankan Tracker Web Resmi (Otomatis Harian)
- Simulasi tanpa menulis file:
  ```bash
  npm run prices:track:dry
  ```
- Filter 1 brand saja:
  ```bash
  node scripts/track-prices.mjs --brand "Mills" --dry-run
  ```
- Update `price-snapshots.json` dan sinkronkan metadata harga di `shoes.json`:
  ```bash
  npm run prices:track
  ```

GitHub Actions (`.github/workflows/track-prices.yml`) menjalankan `npm run prices:track` setiap hari pukul **06.00 WIB (23.00 UTC)**, memvalidasi dataset, menjalankan unit test, lalu melakukan commit otomatis jika ada perubahan snapshot.

### 2. Impor Harga Shopee Real / Kurasi Manual dari Google Sheet
Gunakan template `data/templates/price-snapshots-template.csv`.
Kolom yang didukung:
`slug,date,priceIdr,regularPriceIdr,source,inStock,shopeeUrl,availability,replacedBySlug,note`

- Dari file CSV lokal:
  ```bash
  npm run prices:import -- path/ke/file.csv
  ```
- Dari URL CSV publik Google Sheet (*File → Share → Publish to web → CSV*):
  ```bash
  npm run prices:import -- --url "https://docs.google.com/spreadsheets/d/.../export?format=csv"
  ```

### 3. Integrasi Masa Depan: Shopee Affiliate Open API (`productOfferV2`)
Saat akses Shopee Affiliate Open API di `affiliate.shopee.co.id/open_api/home` sudah aktif:
1. Simpan kredensial di GitHub Secrets (`SHOPEE_AFFILIATE_APP_ID` dan `SHOPEE_AFFILIATE_SECRET`).
2. Tambahkan adapter `shopee_api` di `scripts/track-prices.mjs` yang menulis snapshot ke `src/data/categories/running/price-snapshots.json` dengan `source: "shopee_api"`.
3. Tidak perlu mengubah UI — grafik, badge *"Terpantau Real"*, dan riwayat harga dari bulan-bulan sebelumnya otomatis tersambung.

### 4. Status Ketersediaan & Pengganti (`availability` & `replacedBySlug`)
- `available` (default): tampil penuh di Finder, Katalog, Rekomendasi Mirip, dan Rotasi.
- `limited`: stok terbatas / seri lama; tetap muncul namun skornya diturunkan sedikit (`-5`) dan menampilkan badge *"Stok Terbatas"*.
- `discontinued`: disembunyikan dari Finder, Rekomendasi Mirip, Rotasi, dan default Katalog (tetap bisa ditemukan lewat pencarian/SEO), sambil menampilkan banner *"Stok Habis / Seri Lama"* dan tombol ke model pengganti (`replacedBySlug`).

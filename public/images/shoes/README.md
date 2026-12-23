# Konvensi Foto Sepatu (`public/images/shoes/`)

Letakkan foto sepatu *side-profile* dengan latar belakang transparan di folder ini menggunakan nama file sesuai `slug` masing-masing sepatu:

```
public/images/shoes/<slug>.webp
```

Contoh:
- `public/images/shoes/ortuseight-hyperblast-2-0.webp`
- `public/images/shoes/asics-novablast-5.webp`
- `public/images/shoes/nike-pegasus-41.webp`

### Spesifikasi yang Disarankan
- Format: **WebP** transparan (RGBA)
- Orientasi: **Tampak samping (side-profile)** menghadap ke kanan
- Rasio aspek: Sekitar `16:9` atau `2:1` dengan margin transparan tipis di sekeliling sepatu
- Ukuran file: Idealnya `< 80 KB` per file

### Aktivasi Otomatis
Jalankan:
```bash
npm run images:check
```
(atau langsung `npm run build` / `npm run dev` — keduanya otomatis menjalankan `check-images.mjs --write`).

Skrip tersebut membuat manifest `src/data/generated/available-images.json`. Sepatu yang sudah memiliki file `.webp` akan langsung menampilkan foto asli, sedangkan sepatu yang belum memiliki foto akan otomatis menggunakan ilustrasi vektor SVG parametrik (tanpa error 404 di browser).

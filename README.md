# situs-azikri

Register riset statis: sembilan belas hipotesis trading yang semuanya tertutup, plus catatan cara angkanya didapat.

**Live:** https://mhmdazikri26.github.io/

- `index.html` — hero, register 19 baris, grafik carry, kontak
- `catatan.html` — rantai 6 langkah, 4 koreksi, 3 instrumen
- `404.html` — halaman error; tautan **dan** asetnya root-absolute karena disajikan untuk path apa pun
- `favicon.svg` — mark "A" dengan garis aksen di kaki, palet dari `tokens.css`
- `preview.png` — kartu preview 1200x630, di-render dari hero asli oleh `make-preview.mjs`
- `tokens.css` / `base.css` — token warna, huruf, dan reset; satu-satunya tempat nilai mentah
- `site.css` — seluruh gaya, nol literal warna

## Jalankan lokal

```bash
npm run serve        # node serve-gh.mjs 8811 -> http://127.0.0.1:8811/
```

`serve-gh.mjs` meniru GitHub Pages: path yang tidak ada dilayani `404.html` **dengan status 404**.
`python -m http.server` tidak bisa dipakai untuk menguji halaman error, karena ia mengembalikan
halaman direktori bawaannya sendiri dan audit akan lulus untuk alasan yang salah.

## Gerbang

```bash
npm run gate         # semuanya: sloplint, a11y, kontras, render, geometri
```

Butuh server hidup di `:8811`. Isinya:

| perintah | yang diperiksa |
| --- | --- |
| `bash lint-http.sh` | sloplint 3 halaman, **lewat HTTP** |
| `node a11y-audit.mjs` | axe-core WCAG 2.1 AA, 4 konteks termasuk 404 dari path dalam |
| `node a11y-contrast.mjs` | kontras yang axe serahkan ke manusia, diukur lewat piksel canvas |
| `node verify-render.mjs` | 9 lebar x 3 halaman: kotak terlebar, font, console |
| `node measure-layout.mjs` | geometri kepala, posisi CTA, jarak antar bagian |
| `node make-preview.mjs` | render ulang `preview.png`, assert 1200x630 dari header IHDR |

### Kenapa gerbang ini ada bentuknya begini

`verify-render.mjs` memeriksa **kotak elemen terlebar**, bukan `scrollWidth`. `scrollWidth` saja
buta: induk ber-`overflow-x: clip` menahannya di lebar layar sementara isinya terpotong.

`make-preview.mjs` membaca ulang header IHDR hasilnya. `deviceScaleFactor: 2` pernah menghasilkan
PNG 2400x1260 sementara `og:image` menyatakan 1200x630, dan tidak ada gerbang lain yang menangkapnya.

`a11y-contrast.mjs` mengambil warna lewat sampling piksel 1x1 di canvas, bukan dengan memparse
`getComputedStyle`. Browser mengembalikan `oklch(...)` untuk token di sini, dan memparse tiga angka
pertamanya sebagai RGB menghasilkan rasio **1:1** — mustahil, tanda parser rusak. Skrip ini juga
mengunci kalibrasi: ink di atas paper harus 15,5-17,5:1 (terukur 16,62:1), jadi kalau parsernya
rusak lagi, gerbangnya gagal alih-alih diam-diam meloloskan segalanya.

`a11y-audit.mjs` menghitung `aria-prohibited-attr` sebagai **gagal** meski axe menaruhnya di
`incomplete`. Untuk aturan itu pesannya sudah pasti: nama aksesibel tidak akan sampai ke AT.
Tanpa ini, `aria-label` di `<div>` tanpa role lolos dari gerbang (terbukti lewat mutasi).

`lint-http.sh` menjalankan sloplint lewat `--url`, bukan path berkas. Dengan `file://`,
`href="/site.css"` tidak termuat, halaman dinilai tanpa gaya, dan muncul REFLEX palsu.

`404.html` memakai tautan **dan** aset root-absolute (`/site.css`). Halaman ini disajikan untuk
path apa pun; versi relatif membuat `/riset/hipotesis/lama` meminta `/riset/hipotesis/site.css`
dan halaman tampil tanpa gaya sama sekali.

Gate tersembunyi (`C:\azhidden\accept.mjs`, 62 cek) dan mutation probe
(`C:\azhidden\mutate.mjs`, 16 mutasi) sengaja disimpan di luar repo: penulis halaman
tidak boleh melihat ukuran yang dipakai menilainya.

### Membuktikan gerbangnya tidak tumpul

```bash
npm run a11y:bite    # suntik 5 cacat a11y yang sudah diketahui, semua harus tertangkap
npm run mutate:a11y  # rusak parser kontras / hapus role=group / suntik img tanpa alt
```

`0 pelanggaran` tidak berarti apa-apa kalau auditornya tidak jalan. `a11y-bite.mjs` menyuntik
`img` tanpa alt, kontras rendah, heading melompat, tombol tanpa nama, dan input tanpa label;
kelimanya harus muncul sebagai pelanggaran.

## Deploy

Repo `mhmdazikri26/mhmdazikri26.github.io` adalah user site, jadi disajikan di root
domain tanpa subpath. Push ke `main` memicu build Pages otomatis. `.nojekyll` ada
supaya tidak difilter Jekyll.

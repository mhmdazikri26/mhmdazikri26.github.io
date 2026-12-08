# situs-azikri

Register riset statis: sembilan belas hipotesis trading yang semuanya tertutup, plus catatan cara
angkanya didapat.

**Live:** https://mhmdazikri26.github.io/

Dua halaman isi, satu halaman error, plus seperangkat gerbang yang membuktikan klaimnya sendiri.
Tanpa build step: HTML dan CSS dikirim apa adanya.

## Isi situs

| berkas | isi |
| --- | --- |
| `index.html` | hero, register 19 baris, grafik carry, kontak |
| `catatan.html` | rantai 6 langkah, 4 koreksi, 3 instrumen |
| `404.html` | halaman error; tautan **dan** asetnya root-absolute karena disajikan untuk path apa pun |
| `favicon.svg` | mark "A" dengan garis aksen di kaki, palet dari `tokens.css` |
| `preview.png` | kartu preview 1200x630, di-render dari hero asli oleh `make-preview.mjs` |
| `robots.txt` | izin crawler + penunjuk sitemap |
| `sitemap.xml` | 2 URL publik (404 sengaja tidak didaftarkan: `noindex`) |
| `tokens.css` / `base.css` | token warna, huruf, dan reset; satu-satunya tempat nilai mentah |
| `site.css` | seluruh gaya, nol literal warna |
| `SPEC.md` | spesifikasi awal: palet, batasan, ukuran yang dinilai |
| `serve-gh.mjs` | emulator GitHub Pages untuk pengembangan lokal |
| `need-server.mjs` | cek server hidup sebelum mengukur; keluar `9` kalau tidak, bukan `1` |

## Jalankan lokal

```bash
npm run serve        # node serve-gh.mjs 8811 -> http://127.0.0.1:8811/
```

`serve-gh.mjs` meniru GitHub Pages: path yang tidak ada dilayani `404.html` **dengan status 404**.
`python -m http.server` tidak bisa dipakai untuk menguji halaman error, karena ia mengembalikan
halaman direktori bawaannya sendiri dan audit akan lulus untuk alasan yang salah.

## Arti exit code

Ini aturan yang berlaku untuk **semua** skrip di bawah, dan alasannya pernah salah dibaca:

| kode | arti |
| --- | --- |
| `0` | terukur, tidak ada temuan |
| `1` | terukur, **ada** temuan |
| `9` | **tidak terukur**, yaitu server mati, direktori kerja hilang, atau `mktemp` gagal |

`9` ada karena `fallback-check.sh` dulu melaporkan "tidak ada regresi" ketika servernya sebenarnya
sudah mati: skripnya tidak menemukan apa pun karena tidak memeriksa apa pun. `0` dan `9` tidak
boleh tertukar.

Aturan itu sempat bocor di **tiga** tempat, semuanya sudah ditutup dan dibuktikan:

- `lint-http.sh` mengakhiri dengan `exit $bad`, jadi server mati keluar **3** (tiga halaman
  "gagal") dan terbaca sebagai tiga temuan konten. Sekarang ada cek status lebih dulu: mati = `9`.
- `gate.sh` menghitung exit code apa pun sebagai "gagal". Kalau server mati di tengah jalan,
  hasilnya "gerbang gagal: 5" padahal yang terjadi adalah tidak ada yang terukur. Sekarang `9`
  diteruskan apa adanya.
- Delapan skrip `.mjs` (`a11y-audit`, `a11y-contrast`, `a11y-bite`, `verify-render`,
  `measure-layout`, `font-usage`, `font-actual`, `perf-audit`) keluar `1` saat server mati, karena
  `page.goto` melempar `ERR_CONNECTION_REFUSED` dan Node keluar `1`. Paling parah `perf-audit`:
  ia mencetak `perf=0 ... bytes=NaNKB` lalu **lulus**, sehingga skor 0 dilaporkan sebagai hasil
  pengukuran. Sekarang semuanya memanggil `need-server.mjs` di awal dan keluar `9`.

Setelah itu disapu lagi: **sepuluh** skrip lain punya cacat sama, dan tiga di antaranya lebih
buruk karena **lulus palsu** di server mati:

| skrip | sebelum | sesudah |
| --- | --- | --- |
| `seo-detail`, `seo-catch` | `0`, mencetak `SEO=0` sebagai hasil ukur | `9` |
| `live-nav-check` | `0`, tapi URL produksi ditanam mati sehingga argumen diabaikan | `9`, dan `BASE` kini bisa di-override |
| `a11y-detail`, `make-preview`, `perf-blame`, `perf-cls`, `perf-metrics` | `1` | `9` |
| `canonical-check` | `1` (crash `TypeError` setelah mengukur) | `9` |

`canonical-check` punya cacat tambahan: ia mencetak `score: 1` dengan benar lalu crash karena
`a.details` tidak ada saat audit **lulus**. Alat yang crash setelah mengukur dengan benar tetap
keluar `1`, dan `1` terbaca sebagai temuan. Sekarang `0` = canonical valid, `1` = gagal,
`2` = tidak berlaku.

Kesembilan belas skrip pengukuran diuji dua arah: dengan server hidup, dan dengan
`http://127.0.0.1:9999/` yang tidak ada apa pun. Karena itu pula tidak ada `2>/dev/null` di skrip pengukuran: error yang
menjelaskan kenapa angka kosong justru dibuang.

Skrip juga tidak boleh menganggap exit code per-run sebagai alasan berhenti: `perf-audit` keluar `1`
kalau skor di bawah 90, dan itu **data**, bukan alasan membatalkan seluruh pengumpulan.

## Skrip npm

19 entri. Semuanya butuh server hidup di `:8811` kecuali `serve`.

| perintah | yang dijalankan | kapan dipakai |
| --- | --- | --- |
| `npm run serve` | `serve-gh.mjs 8811` | terminal lain, sebelum apa pun |
| `npm run gate` | `lint` + `a11y` + `verify` | sebelum commit |
| `npm run lint` | `lint-http.sh` | cepat: sloplint 3 halaman lewat HTTP |
| `npm run a11y` | `a11y-audit.mjs` + `a11y-contrast.mjs` | axe + kontras manual |
| `npm run a11y:bite` | `a11y-bite.mjs` | buktikan auditornya tidak tumpul |
| `npm run mutate:a11y` | `a11y-mutate.sh` | buktikan gerbang a11y menggigit |
| `npm run verify` | `verify-render.mjs` + `measure-layout.mjs` | 9 lebar x 3 halaman + geometri |
| `npm run cls` | `cls-gate.mjs` | CLS sebenarnya lewat `PerformanceObserver` |
| `npm run mutate:cls` | `cls-mutate.sh` | buktikan gerbang CLS menggigit |
| `npm run perf` | `perf-audit.mjs` | Lighthouse 4 kategori |
| `npm run perf:baseline` | `perf-baseline.sh` | 3 run, lapor **median** |
| `npm run verify:all` | `verify-all.sh` | semua gerbang + probe, satu laporan |
| `npm run check:parallel` | `gate-parallel-check.sh` | dua `gate.sh` bersamaan tidak bertabrakan |
| `npm run mutate:parallel` | `gate-parallel-mutate.sh` | buktikan cek paralel itu menggigit |
| `npm run preview` | `make-preview.mjs` | render ulang `preview.png` |
| `npm run fonts:usage` | `font-usage.mjs` | font mana yang benar-benar dipakai render |
| `npm run fonts:actual` | `font-actual.mjs` | byte yang **benar-benar** diunduh |
| `npm run fonts:budget` | `font-budget.sh` | byte per keluarga/weight |
| `npm run check:tools` | `tools-check.sh` | setiap alat ukur menghasilkan angka masuk akal |

## Skrip yang tidak punya entri npm

13 berkas. Dipakai langsung, biasanya untuk menyelidiki satu pertanyaan.

| berkas | pertanyaan yang dijawab |
| --- | --- |
| `gate.sh` | gerbang lengkap via HTTP: status, a11y, kontras, render. Butuh server di `:8811` |
| `a11y-detail.mjs` | detail satu aturan axe: node, atribut, alasan |
| `canonical-check.mjs` | dump audit `canonical` apa adanya: score, explanation |
| `cls-bisect.sh` | perubahan CSS mana yang benar-benar dibutuhkan; bisa dibalik tanpa gagal = kode mati |
| `live-nav-check.mjs` | verifikasi produksi: nav tetap satu baris setelah `.nav__meta` dipindah |
| `perf-blame.mjs` | siapa yang bergeser: font atau struktur (blokir font, bandingkan geometri) |
| `perf-cls.mjs` | detail `layout-shifts` Lighthouse + posisi elemen sebelum/sesudah font |
| `perf-metrics.mjs` | metrik Literata vs fallback untuk `size-adjust` + ascent/descent override |
| `post-preconnect-check.sh` | cek cepat setelah menambah preconnect: tidak boleh ada regresi |
| `seo-detail.mjs` | audit SEO mana yang gagal |
| `seo-consistency.sh` | SEO konsisten atau fluktuasi: 5 run |
| `seo-catch.mjs` | loop sampai menemukan run yang skornya di bawah 100 |
| `run-mutate.sh` | ringkasan mutation probe tersembunyi |

## Kenapa gerbang ini ada bentuknya begini

`verify-render.mjs` memeriksa **kotak elemen terlebar**, bukan `scrollWidth`. `scrollWidth` saja
buta: induk ber-`overflow-x: clip` menahannya di lebar layar sementara isinya terpotong.

`make-preview.mjs` membaca ulang header IHDR hasilnya. `deviceScaleFactor: 2` pernah menghasilkan
PNG 2400x1260 sementara `og:image` menyatakan 1200x630, dan tidak ada gerbang lain yang menangkapnya.

`a11y-contrast.mjs` mengambil warna lewat sampling piksel 1x1 di canvas, bukan dengan memparse
`getComputedStyle`. Browser mengembalikan `oklch(...)` untuk token di sini, dan memparse tiga angka
pertamanya sebagai RGB menghasilkan rasio **1:1**, mustahil, tanda parser rusak. Skrip ini juga
mengunci kalibrasi: ink di atas paper harus 15,5-17,5:1 (terukur 16,62:1), jadi kalau parsernya
rusak lagi, gerbangnya gagal alih-alih diam-diam meloloskan segalanya.

`a11y-audit.mjs` menghitung `aria-prohibited-attr` sebagai **gagal** meski axe menaruhnya di
`incomplete`. Untuk aturan itu pesannya sudah pasti: nama aksesibel tidak akan sampai ke AT.
Tanpa ini, `aria-label` di `<div>` tanpa role lolos dari gerbang (terbukti lewat mutasi).

`lint-http.sh` menjalankan sloplint lewat `--url`, bukan path berkas. Dengan `file://`,
`href="/site.css"` tidak termuat, halaman dinilai tanpa gaya, dan muncul REFLEX palsu.

`gate.sh` dan `lint-http.sh` memakai direktori `mktemp` per-run supaya dua gate paralel tidak
saling menimpa berkas. `gate-parallel-check.sh` membuktikannya, dan
`gate-parallel-mutate.sh` membuktikan bahwa bukti itu tidak hampa.

`perf-baseline.sh` menilai **median**, bukan minimum. Satu run bisa jatuh ke 71 karena GC atau
disk, dan gerbang yang gagal 1 dari 3 kali adalah gerbang yang buruk. Nilai minimum tetap
dicetak sebagai informasi derau, bukan sebagai keputusan.

`perf-audit.mjs` mengaudit `/` untuk homepage, bukan `/index.html`. Lighthouse menilai canonical
yang menunjuk ke `/` sebagai "menunjuk root, bukan halaman setara" ketika URL yang diaudit adalah
`/index.html`, sehingga SEO terbaca 92 pada halaman yang sebenarnya benar. Ini bug pengukuran yang
sempat disangka cacat situs.

`404.html` memakai tautan **dan** aset root-absolute (`/site.css`). Halaman ini disajikan untuk
path apa pun; versi relatif membuat `/riset/hipotesis/lama` meminta `/riset/hipotesis/site.css`
dan halaman tampil tanpa gaya sama sekali.

## Membuktikan gerbangnya tidak tumpul

```bash
npm run a11y:bite      # suntik 5 cacat a11y yang sudah diketahui, semua harus tertangkap
npm run mutate:a11y    # rusak parser kontras / hapus role=group / suntik img tanpa alt
npm run mutate:cls     # balik tiap perbaikan CLS, gate harus gagal
npm run check:tools    # setiap alat ukur harus menghasilkan angka, bukan 0
```

`0 pelanggaran` tidak berarti apa-apa kalau auditornya tidak jalan. `a11y-bite.mjs` menyuntik
`img` tanpa alt, kontras rendah, heading melompat, tombol tanpa nama, dan input tanpa label;
kelimanya harus muncul sebagai pelanggaran.

Aturan umumnya: **setiap gerbang punya mutation probe**. Gerbang tanpa probe adalah gerbang yang
belum diketahui bisa gagal.

`a11y-mutate.sh` punya cacat yang sama dan lebih halus: ia menguji di port `8841` tanpa pernah
menyalakan server di port itu. Ketiga "TERTANGKAP" muncul karena koneksi ditolak, dan `exit 1`
dari crash itu kebetulan sama dengan `exit 1` yang diharapkan. Probe yang lulus karena alasan yang
salah lebih buruk daripada tidak ada probe. Sekarang probe itu menyalakan servernya sendiri,
menunggu siap, dan **menjalankan kontrol dulu**: tanpa mutasi, gerbang harus `0`. Kalau server
tidak siap, hasilnya `9`, bukan lulus.

Untuk semantik exit code, probe-nya sederhana dan wajib: jalankan gerbangnya dengan server hidup
(harus `0`) **dan** dengan port kosong seperti `http://127.0.0.1:9999` (harus `9`). Gerbang yang
mengembalikan kode sama di kedua kondisi tidak membedakan "gagal" dari "tidak terukur".

```bash
bash gate.sh                        # 0
bash gate.sh http://127.0.0.1:9999  # 9
```

Gate tersembunyi (`C:\azhidden\accept.mjs`, 62 cek) dan mutation probe
(`C:\azhidden\mutate.mjs`, 16 mutasi) sengaja disimpan di luar repo: penulis halaman
tidak boleh melihat ukuran yang dipakai menilainya.

## Angka terakhir

Diukur pada commit terakhir, bukan target.

| metrik | nilai |
| --- | --- |
| performa Lighthouse (produksi, median 3 run) | 99 / 99 / 99 |
| LCP (produksi) | 1,7 / 1,5 / 1,6 s |
| CLS | 0 / 0,003 / 0,021 |
| SEO | 100 / 100 / 63 (404 `noindex`, disengaja) |
| pelanggaran axe (4 konteks) | 0 |
| kontras ink di atas paper | 16,62:1 |
| byte font yang benar-benar diunduh | 4 woff2, 93 KB |

`93 KB` adalah hasil rekaman request jaringan, bukan jumlah isi CSS Google. CSS itu mencantumkan
semua subset, sementara browser hanya mengambil yang cocok dengan glyph terpakai. Angka 301 KB
yang sempat ditulis di sini salah karena menghitung subset yang tidak pernah diminta.

## Deploy

Repo `mhmdazikri26/mhmdazikri26.github.io` adalah user site, jadi disajikan di root
domain tanpa subpath. Push ke `main` memicu build Pages otomatis. `.nojekyll` ada
supaya tidak difilter Jekyll.

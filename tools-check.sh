#!/usr/bin/env bash
# Verifikasi alat ukur baru: setiap skrip harus jalan dan menghasilkan angka
# yang masuk akal. Alat yang melapor 0 byte untuk semua hal adalah alat rusak.
set -u
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || exit 9
bad=0
D=$(mktemp -d "${TMPDIR:-/tmp}/tools-XXXXXX") || exit 9

t() { local n="$1"; shift; "$@" > "$D/$n.log" 2>&1; local rc=$?; printf '%-24s exit=%s\n' "$n" "$rc"; [ "$rc" != 0 ] && bad=$((bad+1)); return 0; }

t font-usage       node font-usage.mjs
t font-actual      node font-actual.mjs
t font-budget      bash font-budget.sh
t perf-baseline    bash perf-baseline.sh
t post-preconnect  bash post-preconnect-check.sh

echo
echo "=== sanity: angka tidak boleh nol semua ==="
# font-budget: tiap baris harus punya byte > 0
if grep -qE '0 berkas| 0 B \(  0 KB\)' "$D/font-budget.log"; then
  echo "GAGAL font-budget: ada baris 0 byte -> pengukuran rusak"; bad=$((bad+1))
  grep -E '0 berkas' "$D/font-budget.log" | head -3
else
  echo "OK    font-budget: semua baris punya byte"
fi

# font-actual: harus ada woff2 terunduh
if grep -qE 'woff2: [1-9]' "$D/font-actual.log"; then
  echo "OK    font-actual: woff2 terdeteksi"
  grep -E 'woff2: ' "$D/font-actual.log" | head -3
else
  echo "GAGAL font-actual: tidak ada woff2 terdeteksi"; bad=$((bad+1))
fi

# font-usage: harus melaporkan kombinasi nyata
if grep -qE 'Public Sans.*node' "$D/font-usage.log"; then
  echo "OK    font-usage: kombinasi font terdeteksi"
else
  echo "GAGAL font-usage: tidak ada kombinasi terdeteksi"; bad=$((bad+1))
fi

# perf-baseline: harus melaporkan 3 halaman + 9 pengukuran (3 run)
if grep -qE 'perf median.*min' "$D/perf-baseline.log" && grep -q '9 pengukuran' "$D/perf-baseline.log"; then
  echo "OK    perf-baseline: tabel median + 9 pengukuran"
  grep -E 'perf median terendah' "$D/perf-baseline.log"
else
  echo "GAGAL perf-baseline: format keluaran tidak dikenali"; bad=$((bad+1))
  head -3 "$D/perf-baseline.log"
fi

echo
echo "alat gagal: $bad"
[ "$bad" = 0 ] && rm -rf "$D" || echo "log: $D"
exit $bad

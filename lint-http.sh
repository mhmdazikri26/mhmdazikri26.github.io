#!/usr/bin/env bash
# sloplint lewat HTTP. file:// membuat href="/site.css" tidak termuat -> angka palsu.
set -u
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || exit 9
SL="C:/Users/ASUS TUF/AppData/Local/hermes/skills/creative/hallmark/scripts/sloplint.mjs"
BASE="${1:-http://127.0.0.1:8811}"
BASE="${BASE%/}"
bad=0
# Server mati != 3 halaman gagal. Tanpa cek ini, server mati keluar 3 dan
# terbaca sebagai "ada 3 temuan konten". Pelajaran dari fallback-check.sh.
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 8 "$BASE/index.html" 2>&1 || true)
if [ "$code" != "200" ]; then
  echo "server tidak hidup di $BASE (status ${code:-000}). Jalankan: npm run serve"
  exit 9
fi
# direktori per-run: dua gate paralel tidak boleh saling menimpa berkas
OUT=$(mktemp -d "${TMPDIR:-/tmp}/sloplint-XXXXXX") || exit 9
for pg in index.html catatan.html 404.html; do
  HALLMARK_PUPPETEER="$PWD/node_modules/puppeteer-core" \
    node "$SL" --url "$BASE/$pg" --genre editorial --render > "$OUT/$pg" 2>&1
  rc=$?
  line=$(grep -o 'sloplint: .*' "$OUT/$pg" | tail -1)
  echo "$pg exit=$rc | $line"
  if [ "$rc" != "0" ]; then
    bad=$((bad+1))
    echo "  detail: $OUT/$pg"
  fi
done
echo "---"
echo "halaman gagal: $bad"
[ "$bad" = "0" ] && rm -rf "$OUT"
exit $bad

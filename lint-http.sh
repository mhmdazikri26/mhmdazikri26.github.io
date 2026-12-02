#!/usr/bin/env bash
# sloplint lewat HTTP. file:// membuat href="/site.css" tidak termuat -> angka palsu.
set -u
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || exit 9
SL="C:/Users/ASUS TUF/AppData/Local/hermes/skills/creative/hallmark/scripts/sloplint.mjs"
BASE="${1:-http://127.0.0.1:8811}"
BASE="${BASE%/}"
bad=0
for pg in index.html catatan.html 404.html; do
  HALLMARK_PUPPETEER="$PWD/node_modules/puppeteer-core" \
    node "$SL" --url "$BASE/$pg" --genre editorial --render > ".h-$pg" 2>&1
  rc=$?
  line=$(grep -o 'sloplint: .*' ".h-$pg" | tail -1)
  echo "$pg exit=$rc | $line"
  [ "$rc" != "0" ] && bad=$((bad+1))
done
echo "---"
echo "halaman gagal: $bad"
exit $bad

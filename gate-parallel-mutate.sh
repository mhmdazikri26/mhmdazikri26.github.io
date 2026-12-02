#!/usr/bin/env bash
# Mutation probe untuk gate-parallel-check.sh.
# Kalau artefak nama-tetap dikembalikan, check WAJIB gagal. Kalau tidak, check-nya hampa.
set -u
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || exit 9
cp lint-http.sh lint-http.sh.orig || exit 9

# kembalikan .h-<page> nama tetap (mutasi: tabrakan antar run)
python - <<'PY'
import io
p='lint-http.sh'
s=io.open(p,encoding='utf-8').read()
s=s.replace('OUT=$(mktemp -d "${TMPDIR:-/tmp}/sloplint-XXXXXX") || exit 9','OUT=.',1)
s=s.replace('"$OUT/$pg"','".h-$pg"',10)
s=s.replace('[ "$bad" = "0" ] && rm -rf "$OUT"','',1)
io.open(p,'w',encoding='utf-8',newline='\n').write(s)
PY

bash gate-parallel-check.sh > /tmp/gpc-mut.log 2>&1
rc=$?
mv lint-http.sh.orig lint-http.sh
rm -f .h-*.html

if [ "$rc" != "0" ]; then
  echo "TERTANGKAP  artefak nama-tetap dikembalikan (check exit $rc)"
  exit 0
fi
echo "LOLOS       check tetap exit 0 padahal artefak bertabrakan — gate hampa"
exit 1

#!/usr/bin/env bash
# Mutation probe untuk a11y gates: setiap mutasi harus bikin gate exit 1.
#
# Probe ini menyalakan servernya SENDIRI di :8841. Dulu ia memakai port yang
# tidak pernah dihidupkan, sehingga "tertangkap" muncul karena koneksi ditolak
# (exit 1) dan kebetulan sama dengan exit 1 yang diharapkan. Probe yang lulus
# karena alasan yang salah lebih buruk daripada tidak ada probe.
set -u
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || exit 9
PORT=8841
BASE="http://127.0.0.1:${PORT}/"
fails=0

node serve-gh.mjs "$PORT" > .mut-server.log 2>&1 &
SRV=$!
cleanup() { kill "$SRV" 2>/dev/null; wait "$SRV" 2>/dev/null; rm -f .mut-server.log; }
trap cleanup EXIT

# tunggu siap; gagal siap = tak terukur (9), bukan lolos (0)
up=0
for _ in $(seq 1 40); do
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 2 "${BASE}index.html" 2>/dev/null || true)
  [ "$code" = "200" ] && { up=1; break; }
  sleep 0.25
done
if [ "$up" != "1" ]; then
  echo "server probe tidak siap di $BASE. Tidak ada yang bisa diuji, jadi bukan lulus."
  exit 9
fi

run() {
  local label="$1"; shift
  local expect="$1"; shift
  "$@" > .mut.out 2>&1
  local got=$?
  if [ "$got" = "$expect" ]; then
    echo "TERTANGKAP  $label (exit $got)"
  else
    echo "LOLOS       $label (exit $got, harusnya $expect)"
    fails=$((fails+1))
  fi
}

# --- 0. Kontrol: tanpa mutasi, gerbangnya harus LULUS. ---
# Tanpa kontrol ini, "exit 1" bisa berasal dari keadaan yang sudah rusak.
run "kontrol: tanpa mutasi harus lulus" 0 node a11y-audit.mjs "$BASE"
run "kontrol: kontras tanpa mutasi harus lulus" 0 node a11y-contrast.mjs "$BASE"

# --- 1. Parser kontras dirusak: kembali ke ambil angka mentah dari oklch() ---
cp a11y-contrast.mjs a11y-contrast.mjs.orig
python - <<'PY'
import io
p='a11y-contrast.mjs'
s=io.open(p,encoding='utf-8').read()
old_start = s.index("  const parse = (c) => {")
old_end = s.index("  };", s.index("return [d[0], d[1], d[2]];")) + 4
bad = """  const parse = (c) => {
    const m = c.match(/[\\d.]+/g);
    return m ? m.slice(0, 3).map(Number) : null;
  };
"""
io.open(p,'w',encoding='utf-8',newline='\n').write(s[:old_start] + bad + s[old_end:])
PY
run "parser kontras dirusak (oklch dibaca sebagai rgb)" 1 node a11y-contrast.mjs "$BASE"
mv a11y-contrast.mjs.orig a11y-contrast.mjs

# --- 2. role=group dihapus dari index.html ---
cp index.html index.html.orig
python - <<'PY'
import io
p='index.html'
s=io.open(p,encoding='utf-8').read()
io.open(p,'w',encoding='utf-8',newline='\n').write(s.replace(' role="group"','',1))
PY
run "role=group dihapus (aria-label kembali mati)" 1 node a11y-audit.mjs "$BASE"
mv index.html.orig index.html

# --- 3. Cacat a11y disuntik permanen ke 404.html ---
cp 404.html 404.html.orig
python - <<'PY'
import io
p='404.html'
s=io.open(p,encoding='utf-8').read()
io.open(p,'w',encoding='utf-8',newline='\n').write(s.replace('</main>','<img src="/preview.png" width="10" height="10"></main>',1))
PY
run "img tanpa alt disuntik ke 404" 1 node a11y-audit.mjs "$BASE"
mv 404.html.orig 404.html

echo "---"
echo "mutasi lolos: $fails"
exit $fails

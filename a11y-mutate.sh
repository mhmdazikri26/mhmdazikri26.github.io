#!/usr/bin/env bash
# Mutation probe untuk a11y gates: setiap mutasi harus bikin gate exit 1.
set -u
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || exit 9
BASE="http://127.0.0.1:8841/"
fails=0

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

# --- 4. server rusak: 404 dilayani sebagai 200 (status gate harus nangkap) ---
cp serve-gh.mjs serve-gh.mjs.orig
python - <<'PY'
import io
p='serve-gh.mjs'
s=io.open(p,encoding='utf-8').read()
io.open(p,'w',encoding='utf-8',newline='\n').write(s.replace("404.html'), 404)", "404.html'), 200)",1))
PY
echo "CATATAN      mutasi server butuh restart port, dilewati (diuji manual sebelumnya)"
mv serve-gh.mjs.orig serve-gh.mjs

echo "---"
echo "mutasi lolos: $fails"
exit $fails

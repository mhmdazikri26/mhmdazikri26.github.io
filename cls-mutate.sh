#!/usr/bin/env bash
# Mutation probe untuk cls-gate: setiap perbaikan CLS yang nyata harus,
# kalau dibalik, membuat gate gagal. Kalau tidak, gerbangnya hampa.
set -u
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || exit 9

cp site.css site.css.orig || exit 9
cp index.html index.html.orig || exit 9

node cls-gate.mjs > .cg-before.log 2>&1
rc_before=$?

# --- mutasi 1: .nav__meta dikembalikan ke DALAM .nav__links (bug asli) ---
python - <<'PY'
import io, re
s = io.open('index.html', encoding='utf-8').read()
m = re.search(r'[ \t]*<span class="nav__meta">[^<]*</span>\n', s)
if m:
    line = m.group(0)
    s = s.replace(line, '', 1)
    s = s.replace('        <div class="nav__links">', '        <div class="nav__links">\n' + line.rstrip(), 1)
    io.open('index.html', 'w', encoding='utf-8', newline='\n').write(s)
PY
node cls-gate.mjs > .cg-mut1.log 2>&1
rc1=$?
cp index.html.orig index.html

# --- mutasi 2: flex-direction: column dibuang dari media query sempit ---
python - <<'PY'
import io
s = io.open('site.css', encoding='utf-8').read()
s = s.replace("""    /* menumpuk: satu baris mark + satu baris tautan. Di kunci eksplisit supaya
       jumlah baris tidak bergantung pada metrik font saat font swap (CLS). */
    flex-direction: column;
    align-items: flex-start;
""", "", 1)
io.open('site.css', 'w', encoding='utf-8', newline='\n').write(s)
PY
node cls-gate.mjs > .cg-mut2.log 2>&1
rc2=$?
cp site.css.orig site.css

rm -f site.css.orig index.html.orig

node cls-gate.mjs > .cg-after.log 2>&1
rc_after=$?

echo "kondisi bersih     exit=$rc_before (harus 0)"
echo "mutasi posisi meta exit=$rc1 (harus != 0)"
echo "mutasi flex-dir    exit=$rc2 (harus != 0)"
echo "setelah pulih      exit=$rc_after (harus 0)"
echo "---"
grep -hE "GAGAL" .cg-mut1.log .cg-mut2.log 2>/dev/null | head -4

[ "$rc_before" = "0" ] && [ "$rc1" != "0" ] && [ "$rc2" != "0" ] && [ "$rc_after" = "0" ] && exit 0
echo "PROBE GAGAL: ada perbaikan yang tidak dijaga gerbang"
exit 1

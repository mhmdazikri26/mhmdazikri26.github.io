#!/usr/bin/env bash
# Uji tiap perubahan CSS satu per satu: apakah benar-benar dibutuhkan?
# Kalau sebuah perubahan bisa dibalik tanpa gate gagal, itu kode mati -> harus dihapus.
set -u
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || exit 9

check() {
  node cls-gate.mjs > "$1" 2>&1
  echo $?
}

cp site.css site.css.orig
cp index.html index.html.orig

base=$(check .m0.log)
echo "baseline exit=$base"

# A. line-height 21px -> 1.05
python - <<'PY'
import io
s = io.open('site.css', encoding='utf-8').read()
s = s.replace('  line-height: 21px;', '  line-height: 1.05;', 1)
io.open('site.css', 'w', encoding='utf-8', newline='\n').write(s)
PY
a=$(check .mA.log)
cp site.css.orig site.css
echo "mutasi line-height 21px->1.05 : exit=$a  $(grep -c GAGAL .mA.log) halaman gagal"

# B. flex-direction: column dihapus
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
b=$(check .mB.log)
cp site.css.orig site.css
echo "mutasi flex-direction dihapus   : exit=$b  $(grep -c GAGAL .mB.log) halaman gagal"

# C. min-height 37px dihapus
python - <<'PY'
import io
s = io.open('site.css', encoding='utf-8').read()
s = s.replace("""    /* tinggi dicadangkan 2 baris (2 x 18.2px): tautan boleh membungkus jadi
       1 atau 2 baris tanpa mengubah tinggi header -> CLS dari font swap hilang. */
    min-height: 37px;
""", "", 1)
io.open('site.css', 'w', encoding='utf-8', newline='\n').write(s)
PY
c=$(check .mC.log)
cp site.css.orig site.css
echo "mutasi min-height dihapus       : exit=$c  $(grep -c GAGAL .mC.log) halaman gagal"

# D. meta dikembalikan ke dalam .nav__links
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
d=$(check .mD.log)
cp index.html.orig index.html
echo "mutasi meta masuk .nav__links   : exit=$d  $(grep -c GAGAL .mD.log) halaman gagal"

rm -f site.css.orig index.html.orig
final=$(check .mF.log)
echo "setelah pulih exit=$final"

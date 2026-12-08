# Gate lengkap: status HTTP, aksesibilitas, kontras, render. Butuh server di :8811.
# Pakai: bash gate.sh   (jalankan `npm run serve` di terminal lain lebih dulu)
set -u
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || exit 9
BASE="${1:-http://127.0.0.1:8811}"
BASE="${BASE%/}/"   # skrip lain menyambung path langsung, wajib ada slash
bad=0
line() { printf '%s\n' "=== $1 ==="; }

if ! curl -s -o /dev/null -w "%{http_code}" --max-time 5 "$BASE/index.html" | grep -q "^200$"; then
  echo "server tidak hidup di $BASE. Jalankan: npm run serve"
  exit 9
fi

line "sloplint (3 halaman, lewat HTTP)"
bash lint-http.sh "$BASE"; rc=$?
# 9 = tidak terukur (server mati di tengah). Jangan dicampur dengan "gagal".
[ "$rc" = "9" ] && { echo "tak terukur saat sloplint: server mati di tengah"; exit 9; }
[ "$rc" != "0" ] && bad=$((bad+1))

line "a11y: pelanggaran + status 404"
node a11y-audit.mjs "$BASE" || bad=$((bad+1))

line "a11y: kontras + kalibrasi"
node a11y-contrast.mjs "$BASE" || bad=$((bad+1))

line "render: overflow + console, 9 lebar x 3 halaman"
node verify-render.mjs "$BASE" || bad=$((bad+1))

line "layout geometry"
node measure-layout.mjs "$BASE" || bad=$((bad+1))

echo "---"
echo "gerbang gagal: $bad"
exit $bad

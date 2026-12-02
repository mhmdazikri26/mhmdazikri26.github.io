#!/usr/bin/env bash
# Bukti tidak ada tabrakan: dua gate.sh berjalan BERSAMAAN harus dua-duanya exit 0,
# dan tidak boleh meninggalkan artefak bertabrakan.
set -u
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || exit 9
D=$(mktemp -d "${TMPDIR:-/tmp}/par-XXXXXX") || exit 9

bash gate.sh > "$D/a.log" 2>&1 &
pa=$!
bash gate.sh > "$D/b.log" 2>&1 &
pb=$!
wait $pa; ra=$?
wait $pb; rb=$?

echo "run A exit=$ra | $(grep -o 'gerbang gagal: .*' "$D/a.log")"
echo "run B exit=$rb | $(grep -o 'gerbang gagal: .*' "$D/b.log")"
echo "a11y run A: $(grep -c 'TOTAL pelanggaran: 0' "$D/a.log")  run B: $(grep -c 'TOTAL pelanggaran: 0' "$D/b.log")"

left=$(ls -a | grep -cE '^\.(a11y|h-|gate)' || true)
echo "artefak tersisa di repo: $left"

rm -rf "$D"
[ "$ra" = "0" ] && [ "$rb" = "0" ] && [ "$left" = "0" ] && exit 0 || exit 1

#!/usr/bin/env bash
# Verifikasi lengkap sebelum commit: semua gerbang + probe mutasi, satu laporan.
set -u
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || exit 9
D=$(mktemp -d "${TMPDIR:-/tmp}/verify-XXXXXX") || exit 9
bad=0

run() {
  local name="$1"; shift
  "$@" > "$D/$name.log" 2>&1
  local rc=$?
  printf '%-24s exit=%s\n' "$name" "$rc"
  [ "$rc" != "0" ] && bad=$((bad+1))
  return 0
}

echo "=== gerbang proyek ==="
run accept           node "C:/azhidden/accept.mjs" .
run cls-gate         node cls-gate.mjs
run a11y-audit       node a11y-audit.mjs
run a11y-contrast    node a11y-contrast.mjs
run verify-render    node verify-render.mjs
run measure-layout   node measure-layout.mjs
run perf-audit       node perf-audit.mjs

echo
echo "=== probe mutasi ==="
run mutate-hidden    node "C:/azhidden/mutate.mjs"
run mutate-a11y      bash a11y-mutate.sh
run mutate-cls       bash cls-mutate.sh

echo
echo "gerbang gagal: $bad"
if [ "$bad" = "0" ]; then rm -rf "$D"; else echo "log disimpan: $D"; fi
exit $bad

#!/usr/bin/env bash
# Baseline LCP/perf, median 3 run. Dipakai untuk mengukur efek preconnect.
set -u
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || exit 9
for i in 1 2 3; do
  node perf-audit.mjs "${1:-http://127.0.0.1:8811/}" 2>/dev/null | grep -E "perf="
  echo "--- run $i ---"
done

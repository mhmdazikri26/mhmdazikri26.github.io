#!/usr/bin/env bash
# SEO konsisten atau fluktuasi? 5 run, laporkan skor + audit yang gagal.
set -u
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || exit 9
BASE="${1:-https://mhmdazikri26.github.io/}"
for i in 1 2 3 4 5; do
  out=$(node seo-detail.mjs "$BASE" 2>&1)
  score=$(printf '%s' "$out" | head -1)
  echo "run $i: $score"
  printf '%s' "$out" | grep -E "^\[seo\]|^\[bp\]" | sed 's/^/        /'
done

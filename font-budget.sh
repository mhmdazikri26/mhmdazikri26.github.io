#!/usr/bin/env bash
# Berapa byte per keluarga/weight. Semua berkas di direktori kerja,
# bukan /tmp: native curl di MSYS tidak selalu bisa membaca /tmp.
set -u
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || exit 9
UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"

measure() {
  local label="$1" query="$2"
  curl -s --max-time 30 -A "$UA" "https://fonts.googleapis.com/css2?${query}&display=swap" -o .fbg.css
  local cssbytes
  cssbytes=$(wc -c < .fbg.css)
  local n=0 total=0
  while IFS= read -r u; do
    [ -z "$u" ] && continue
    curl -s -o .fbg.woff2 --max-time 30 "$u"
    local s
    s=$(wc -c < .fbg.woff2 2>/dev/null || echo 0)
    total=$((total + s)); n=$((n + 1))
  done < <(grep -o 'https://fonts.gstatic.com[^)]*' .fbg.css | tr -d '\r' | sort -u)
  printf '%-40s css=%5dB  %3d berkas  %6d B (%3d KB)\n' "$label" "$cssbytes" "$n" "$total" "$((total / 1024))"
  rm -f .fbg.css .fbg.woff2
}

# 0 byte untuk semuanya mustahil -> kalau terjadi, ukurannya rusak
measure "SEKARANG (semua + italic)" 'family=DM+Mono:wght@400;500&family=Literata:ital,wght@0,400;0,600;1,400&family=Public+Sans:wght@400;500;600'
measure "tanpa italic"              'family=DM+Mono:wght@400;500&family=Literata:wght@400;600&family=Public+Sans:wght@400;500;600'
measure "DM Mono 400,500"           'family=DM+Mono:wght@400;500'
measure "Literata 400,600"          'family=Literata:wght@400;600'
measure "Literata 400,600 + italic" 'family=Literata:ital,wght@0,400;0,600;1,400'
measure "Public Sans 400,500,600"   'family=Public+Sans:wght@400;500;600'

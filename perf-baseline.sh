#!/usr/bin/env bash
# Baseline perf: 3 run, laporkan median LCP + skor terendah.
# Gagal keras (exit 9) kalau server mati — jangan pernah diam-diam kosong.
set -u
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || exit 9
BASE="${1:-http://127.0.0.1:8811/}"
OUT=".pb-$$.log"

code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 8 "${BASE%/}/index.html")
[ "$code" = "200" ] || { echo "server tidak hidup di $BASE (status $code) — jalankan: npm run serve"; exit 9; }

# exit code perf-audit (1 kalau ada skor <90) adalah DATA, bukan alasan berhenti.
# Yang menentukan di sini median dari 3 run, jadi jalankan ketiganya sampai selesai.
for _ in 1 2 3; do
  node perf-audit.mjs "$BASE" >> "$OUT" 2>&1 || true
done

python - "$OUT" <<'PY'
import re, sys, statistics
rows = []
for line in open(sys.argv[1], encoding='utf-8', errors='replace'):
    m = re.match(r'(\S+)\s+perf=(\d+).*LCP=([\d.]+)\s*s', line)
    if m:
        rows.append((m.group(1), int(m.group(2)), float(m.group(3))))
if not rows:
    print('tidak ada hasil terbaca'); sys.exit(1)

by = {}
for page, perf, lcp in rows:
    by.setdefault(page, {'perf': [], 'lcp': []})
    by[page]['perf'].append(perf)
    by[page]['lcp'].append(lcp)

print(f"{'halaman':<15} {'perf median':>11} {'perf min':>9} {'LCP median':>11}  run")
worst = 100
for page, d in by.items():
    med = statistics.median(d['perf'])
    worst = min(worst, med)
    print(f"{page:<15} {med:>11.0f} {min(d['perf']):>9} "
          f"{statistics.median(d['lcp']):>10.2f}s  {d['perf']}")
# Lulus dinilai dari MEDIAN: satu run bisa kena GC/disk dan jatuh ke 70-an
# tanpa ada regresi di situs. Menilai dari min membuat gate gagal acak.
print(f"\nperf median terendah: {worst}  ({len(rows)} pengukuran, min = info noise)")
sys.exit(0 if worst >= 90 else 1)
PY
rc=$?
rm -f "$OUT"
exit $rc

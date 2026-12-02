#!/usr/bin/env bash
# Cek cepat setelah menambah preconnect: tidak boleh ada regresi.
set -u
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || exit 9
echo "preconnect di index: $(grep -c preconnect index.html)"
node a11y-audit.mjs > .pc-a11y.log 2>&1; echo "a11y exit=$?"
grep "TOTAL" .pc-a11y.log
node verify-render.mjs > .pc-render.log 2>&1; echo "render exit=$?"
tail -2 .pc-render.log
node cls-gate.mjs > .pc-cls.log 2>&1; echo "cls exit=$?"
grep -E "OK|GAGAL" .pc-cls.log
rm -f .pc-a11y.log .pc-render.log .pc-cls.log

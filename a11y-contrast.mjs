/* Kenapa axe menandai 22 color-contrast sebagai "incomplete" (bukan violations)?
 * axe menyerah saat kontras tidak bisa dihitung otomatis. Ukur sendirinya.
 * Pakai: node a11y-contrast.mjs [baseUrl]
 */
import { requireServer } from './need-server.mjs';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = process.argv[2] || 'http://127.0.0.1:8811/';
await requireServer(BASE);
const AXE = fs.readFileSync('node_modules/axe-core/axe.min.js', 'utf8');

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
await page.goto(BASE + 'index.html', { waitUntil: 'networkidle0' });
await page.evaluate(AXE);

const res = await page.evaluate(async () => {
  const r = await window.axe.run(document, {
    runOnly: { type: 'rule', values: ['color-contrast'] },
    resultTypes: ['violations', 'incomplete', 'passes'],
  });

  // hitung kontras sendiri untuk node yang axe serahkan ke manusia
  const lum = (rgb) => {
    const [r, g, b] = rgb.map((v) => {
      const s = v / 255;
      return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  // getComputedStyle mengembalikan oklch(), bukan rgb(). Parse angka mentahnya = salah.
  // Sampling piksel canvas adalah ground truth untuk ruang warna apa pun.
  const cv = document.createElement('canvas');
  cv.width = cv.height = 1;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const parse = (c) => {
    if (!c) return null;
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000';
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    const a = d[3];
    if (a < 255) {
      // campur dengan latar paper yang sudah diketahui (alpha compositing)
      const P = [241, 243, 246];
      const k = a / 255;
      return [d[0] * k + P[0] * (1 - k), d[1] * k + P[1] * (1 - k), d[2] * k + P[2] * (1 - k)];
    }
    return [d[0], d[1], d[2]];
  };
  const bgOf = (el) => {
    for (let q = el; q; q = q.parentElement) {
      const c = getComputedStyle(q).backgroundColor;
      if (!c || c === 'transparent' || /rgba\(0,\s*0,\s*0,\s*0\)/.test(c)) continue;
      const p = parse(c);
      if (p) return p;
    }
    return [241, 243, 246]; // paper
  };

  const out = [];
  for (const v of r.incomplete) {
    for (const n of v.nodes) {
      const el = document.querySelector(n.target.join(' '));
      if (!el) continue;
      const cs = getComputedStyle(el);
      const fg = parse(cs.color);
      const bg = bgOf(el.parentElement || el);
      if (!fg) continue;
      const L1 = lum(fg), L2 = lum(bg);
      const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      const px = parseFloat(cs.fontSize);
      const bold = (parseInt(cs.fontWeight, 10) || 400) >= 700;
      const large = px >= 24 || (px >= 18.66 && bold);
      const need = large ? 3 : 4.5;
      out.push({
        sel: n.target.join(' '),
        text: (el.textContent || '').trim().slice(0, 40),
        colorRaw: cs.color,
        color: `rgb(${fg.map((v) => Math.round(v)).join(',')})`,
        bg: `rgb(${bg.map((v) => Math.round(v)).join(',')})`,
        px: Math.round(px),
        large,
        ratio: Math.round(ratio * 100) / 100,
        need,
        pass: ratio >= need,
      });
    }
  }
  return out;
});

const fails = res.filter((r) => !r.pass);

// Kalibrasi: ink di atas paper WAJIB ~16.6:1 (catatan desain). Kalau melenceng jauh,
// yang rusak adalah parser-nya, bukan situsnya — dan gate harus gagal, bukan lolos diam-diam.
const calib = res.filter(
  (r) => Math.round(r.bg.replace(/[^\d,]/g, '').split(',').map(Number)[0]) === 241,
);
let calibBad = 0;
for (const c of calib) {
  if (!(c.ratio > 15.5 && c.ratio < 17.5)) {
    calibBad++;
    console.log(`  KALIBRASI GAGAL: ${c.ratio}:1, harusnya ~16.6:1 (${c.color} on ${c.bg})`);
  }
}
console.log(`kalibrasi ink/paper: ${calib.length ? calib[0].ratio + ':1' : 'tidak ada sampel'} (target 15.5-17.5)`);
console.log(`node diserahkan ke manusia: ${res.length}`);
const bySel = {};
for (const r of res) {
  const k = `${r.color} on ${r.bg} @ ${r.px}px`;
  bySel[k] = bySel[k] || { ...r, n: 0 };
  bySel[k].n++;
}
for (const [k, v] of Object.entries(bySel)) {
  console.log(`  ${v.pass ? 'OK  ' : 'GAGAL'} ${v.ratio}:1 (butuh ${v.need}) ${k} — ${v.n} node`);
}
console.log(`\ngagal kontras: ${fails.length} dari ${res.length}`);
if (fails.length) for (const f of fails.slice(0, 5)) console.log('  ', f.sel, '|', f.text, '|', f.ratio);
process.exit(fails.length || calibBad ? 1 : 0);

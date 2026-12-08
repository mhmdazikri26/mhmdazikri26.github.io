/* Ukur metrik Literata vs fallback supaya bisa dibuat @font-face fallback
 * dengan size-adjust + ascent/descent override. Tanpa ini CLS dari font swap
 * tidak bisa turun tanpa membuang fontnya.
 * Pakai: node perf-metrics.mjs [baseUrl]
 */
import { requireServer } from './need-server.mjs';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = (process.argv[2] || 'http://127.0.0.1:8811/').replace(/\/?$/, '/');
await requireServer(BASE);

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
const p = await browser.newPage();
await p.setViewport({ width: 412, height: 823 });
await p.goto(BASE + 'index.html', { waitUntil: 'networkidle0' });
await p.evaluate(() => document.fonts.ready);

const res = await p.evaluate(() => {
  const cv = document.createElement('canvas');
  const ctx = cv.getContext('2d');
  const SAMPLE = 'Sembilan belas hipotesis, sembilan belas tertutup';

  const probe = (font) => {
    ctx.font = `100px ${font}`;
    const m = ctx.measureText(SAMPLE);
    return {
      width: m.width,
      asc: m.fontBoundingBoxAscent,
      desc: m.fontBoundingBoxDescent,
      // ukur juga glyph x-height proxy lewat 'x'
      xh: ctx.measureText('x').actualBoundingBoxAscent,
    };
  };

  const target = probe('Literata');
  const candidates = {};
  for (const fb of ['Georgia', 'Times New Roman', 'serif', 'ui-serif', 'Public Sans']) {
    candidates[fb] = probe(`"${fb}"`);
  }

  // Literata dipakai juga untuk body? cek
  const bodyFont = getComputedStyle(document.body).fontFamily;
  const h1Font = getComputedStyle(document.querySelector('h1')).fontFamily;

  return { target, candidates, bodyFont, h1Font };
});

console.log('Literata (target):', JSON.stringify(res.target, null, 0));
console.log('h1 font-family   :', res.h1Font);
console.log('body font-family :', res.bodyFont);
console.log('\nfallback kandidat (size-adjust = width_target / width_fallback):');
for (const [k, v] of Object.entries(res.candidates)) {
  const adjust = (res.target.width / v.width) * 100;
  console.log(
    `  ${k.padEnd(16)} width=${v.width.toFixed(1)}  size-adjust=${adjust.toFixed(1)}%  asc=${v.asc.toFixed(0)} desc=${v.desc.toFixed(0)}`,
  );
}

// hitung override untuk fallback terbaik (yang width-nya paling dekat)
const best = Object.entries(res.candidates).sort(
  (a, b) => Math.abs(res.target.width / a[1].width - 1) - Math.abs(res.target.width / b[1].width - 1),
)[0];
const adjust = res.target.width / best[1].width;
console.log(`\nfallback terdekat: ${best[0]}`);
console.log(`  ascent-override  = ${((res.target.asc / best[1].asc) * 100).toFixed(2)}%`);
console.log(`  descent-override = ${((res.target.desc / best[1].desc) * 100).toFixed(2)}%`);
console.log(`  size-adjust      = ${(adjust * 100).toFixed(2)}%`);

await browser.close();

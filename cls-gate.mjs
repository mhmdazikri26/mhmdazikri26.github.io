/* Gerbang CLS: pakai CLS sebenarnya (PerformanceObserver), bukan scrollHeight.
 * scrollHeight ikut berubah karena tinggi teks di bawah fold memang bergantung font —
 * itu bukan pergeseran yang dilihat pengguna. Ambang: 0,1 (standar "good" Core Web Vitals).
 * Elemen kunci (header/nav/h1) tetap diwajibkan stabil <= 2px.
 * Pakai: node cls-gate.mjs [baseUrl]
 */
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = (process.argv[2] || 'http://127.0.0.1:8811/').replace(/\/?$/, '/');
const PAGES = ['index.html', 'catatan.html', '404.html'];
const SELS = ['header', '.nav', 'h1'];
const TOL_PX = 2;
const CLS_MAX = 0.1;
const RUNS = 3; // ambil median: CLS berisik antar-run

// Gerbang ini tidak boleh bisa "gagal" karena server mati: exit 9 = tak terukur,
// beda dari exit 1 = terukur dan gagal. Tanpa ini, server mati terbaca sebagai regresi.
const health = await fetch(BASE + 'index.html').then((r) => r.status).catch(() => 0);
if (health !== 200) {
  console.error(`server tidak hidup di ${BASE} (status ${health}) — jalankan: npm run serve`);
  process.exit(9);
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
let bad = 0;

const measureCls = async (page) => {
  const p = await browser.newPage();
  await p.setViewport({ width: 412, height: 823, deviceScaleFactor: 1.75 });
  await p.evaluateOnNewDocument(() => {
    window.__cls = 0;
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await p.goto(BASE + page, { waitUntil: 'networkidle0' });
  await p.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 600));
  const cls = await p.evaluate(() => window.__cls);
  await p.close();
  return cls;
};

const grab = (p) =>
  p.evaluate((sels) => {
    const o = {};
    for (const s of sels) {
      const el = document.querySelector(s);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      o[s] = { y: Math.round(r.y + scrollY), h: Math.round(r.height) };
    }
    return o;
  }, SELS);

for (const page of PAGES) {
  // 1. CLS nyata
  const runs = [];
  for (let i = 0; i < RUNS; i++) runs.push(await measureCls(page));
  runs.sort((a, b) => a - b);
  const cls = runs[Math.floor(RUNS / 2)];

  // 2. elemen kunci: tidak boleh berubah tinggi/posisi saat font swap
  const pa = await browser.newPage();
  await pa.setViewport({ width: 412, height: 823 });
  await pa.setRequestInterception(true);
  pa.on('request', (r) => (r.url().includes('fonts.g') ? r.abort() : r.continue()));
  await pa.goto(BASE + page, { waitUntil: 'networkidle0' });
  const noFont = await grab(pa);
  await pa.close();

  const pb = await browser.newPage();
  await pb.setViewport({ width: 412, height: 823 });
  await pb.goto(BASE + page, { waitUntil: 'networkidle0' });
  await pb.evaluate(() => document.fonts.ready);
  const withFont = await grab(pb);
  await pb.close();

  const diffs = [];
  for (const s of SELS) {
    if (!noFont[s] || !withFont[s]) continue;
    const dy = Math.abs(withFont[s].y - noFont[s].y);
    const dh = Math.abs(withFont[s].h - noFont[s].h);
    if (dy > TOL_PX || dh > TOL_PX) diffs.push(`${s} dy=${dy} dh=${dh}`);
  }

  const clsBad = cls > CLS_MAX;
  const ok = !clsBad && !diffs.length;
  if (!ok) bad++;
  console.log(
    `${ok ? 'OK    ' : 'GAGAL '}${page.padEnd(14)} CLS=${cls.toFixed(3)} (maks ${CLS_MAX}) ${diffs.length ? '| kunci bergeser: ' + diffs.join(', ') : '| elemen kunci stabil'}`,
  );
}

await browser.close();
console.log(`\nhalaman gagal: ${bad}`);
process.exit(bad ? 1 : 0);

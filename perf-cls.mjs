/* Siapa yang bergeser? Ambil detail audit layout-shifts Lighthouse + ukur sendiri
 * posisi elemen sebelum dan sesudah font selesai dimuat.
 * Pakai: node perf-cls.mjs [baseUrl]
 */
import { requireServer } from './need-server.mjs';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = (process.argv[2] || 'http://127.0.0.1:8811/').replace(/\/?$/, '/');
await requireServer(BASE);

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });

for (const page of ['index.html', 'catatan.html']) {
  const p = await browser.newPage();
  await p.setViewport({ width: 412, height: 823, deviceScaleFactor: 1.75 });

  // catat pergeseran lewat PerformanceObserver, plus elemen penyebabnya
  await p.evaluateOnNewDocument(() => {
    window.__shifts = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        const src = (e.sources || []).map((s) => {
          const n = s.node;
          if (!n) return '(unknown)';
          const cls = n.nodeType === 1 ? n.className || n.tagName : n.nodeName;
          return String(cls).slice(0, 60);
        });
        window.__shifts.push({ value: e.value, t: Math.round(e.startTime), sources: src });
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });

  await p.goto(BASE + page, { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 800));

  const shifts = await p.evaluate(() => window.__shifts || []);
  const total = shifts.reduce((a, s) => a + s.value, 0);

  console.log(`\n### ${page}  CLS=${total.toFixed(3)}  (${shifts.length} pergeseran)`);
  for (const s of shifts.slice(0, 6)) {
    console.log(`  t=${s.t}ms  nilai=${s.value.toFixed(3)}  penyebab: ${s.sources.join(' | ') || '(tak terdeteksi)'}`);
  }

  // bukti langsung: geser posisi h1 antara font fallback dan font akhir
  const geo = await p.evaluate(() => {
    const pick = ['.ledger-card.tally', 'h1', '.page-head', '.ledger-table', 'table'];
    const out = {};
    for (const sel of pick) {
      const el = document.querySelector(sel);
      if (el) {
        const r = el.getBoundingClientRect();
        out[sel] = { top: Math.round(r.top + scrollY), h: Math.round(r.height) };
      }
    }
    out._fonts = document.fonts.status;
    out._loaded = [...document.fonts].filter((f) => f.status === 'loaded').length;
    return out;
  });
  console.log('  geometri akhir:', JSON.stringify(geo));

  await p.close();
}

await browser.close();

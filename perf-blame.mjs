/* Siapa yang bergeser, dihitung manual.
 * Matikan font eksternal (blokir request), ambil geometri; lalu normal, ambil geometri.
 * Selisihnya = pergeseran yang benar-benar disebabkan font vs struktur.
 * Pakai: node perf-blame.mjs [baseUrl]
 */
import { requireServer } from './need-server.mjs';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = (process.argv[2] || 'http://127.0.0.1:8811/').replace(/\/?$/, '/');
await requireServer(BASE);

const SELS = ['h1', '.lede', 'header', '.ledger-card.tally', 'table', 'main', 'main > section:first-child'];

const grab = (p) =>
  p.evaluate((sels) => {
    const o = { _vh: innerHeight, _scrollH: document.documentElement.scrollHeight };
    for (const s of sels) {
      const el = document.querySelector(s);
      if (!el) {
        o[s] = null;
        continue;
      }
      const r = el.getBoundingClientRect();
      o[s] = { y: Math.round(r.y + scrollY), h: Math.round(r.height), w: Math.round(r.width) };
    }
    return o;
  }, SELS);

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });

for (const page of ['index.html', 'catatan.html']) {
  const url = BASE + page;

  // A: font eksternal diblokir -> layout memakai fallback sepanjang waktu
  const pa = await browser.newPage();
  await pa.setViewport({ width: 412, height: 823 });
  await pa.setRequestInterception(true);
  pa.on('request', (r) => (r.url().includes('fonts.g') ? r.abort() : r.continue()));
  await pa.goto(url, { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 400));
  const noFont = await grab(pa);
  await pa.close();

  // B: normal, font termuat
  const pb = await browser.newPage();
  await pb.setViewport({ width: 412, height: 823 });
  await pb.goto(url, { waitUntil: 'networkidle0' });
  await pb.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 400));
  const withFont = await grab(pb);
  await pb.close();

  console.log(`\n### ${page}`);
  console.log(`  scrollH   tanpa font=${noFont._scrollH}  dengan font=${withFont._scrollH}`);
  for (const s of SELS) {
    const a = noFont[s];
    const b = withFont[s];
    if (!a || !b) continue;
    const dy = b.y - a.y;
    const dh = b.h - a.h;
    const dw = b.w - a.w;
    const mark = dy !== 0 || dh !== 0 || dw !== 0 ? '  <-- BERGESER' : '';
    console.log(`  ${s.padEnd(28)} y ${a.y}->${b.y} (${dy >= 0 ? '+' : ''}${dy})  h ${a.h}->${b.h} (${dh >= 0 ? '+' : ''}${dh})  w ${a.w}->${b.w} (${dw >= 0 ? '+' : ''}${dw})${mark}`);
  }
}

await browser.close();

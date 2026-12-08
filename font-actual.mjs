/* Berapa byte font yang BENAR-BENAR diunduh browser?
 * Ground truth: rekam request jaringan saat halaman dimuat.
 * CSS Google mencantumkan semua subset; browser hanya mengambil yang cocok
 * dengan glyph terpakai, jadi menghitung isi CSS akan melebih-lebihkan.
 * Pakai: node font-actual.mjs [baseUrl]
 */
import { requireServer } from './need-server.mjs';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = (process.argv[2] || 'http://127.0.0.1:8811/').replace(/\/?$/, '/');
await requireServer(BASE);
const PAGES = ['index.html', 'catatan.html', '404.html'];

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });

for (const page of PAGES) {
  const p = await browser.newPage();
  await p.setViewport({ width: 1440, height: 900 });

  const reqs = [];
  p.on('response', async (r) => {
    const url = r.url();
    if (!/fonts\.(gstatic|googleapis)/.test(url)) return;
    let len = 0;
    try {
      const h = r.headers()['content-length'];
      if (h) len = parseInt(h, 10);
      else {
        const buf = await r.buffer().catch(() => null);
        if (buf) len = buf.length;
      }
    } catch (e) {
      len = 0;
    }
    reqs.push({ url: url.split('/').slice(-1)[0].slice(0, 40), host: new URL(url).host, len, type: url.endsWith('.woff2') ? 'woff2' : 'css' });
  });

  await p.goto(BASE + page, { waitUntil: 'networkidle0' });
  await p.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 500));

  const woff = reqs.filter((r) => r.type === 'woff2');
  const css = reqs.filter((r) => r.type === 'css');
  const totWoff = woff.reduce((a, r) => a + r.len, 0);
  const totCss = css.reduce((a, r) => a + r.len, 0);

  console.log(`\n### ${page}`);
  console.log(`  css  : ${css.length} berkas, ${totCss} B`);
  console.log(`  woff2: ${woff.length} berkas, ${totWoff} B (${Math.round(totWoff / 1024)} KB)`);
  console.log(`  TOTAL: ${totWoff + totCss} B (${Math.round((totWoff + totCss) / 1024)} KB)`);
  for (const r of woff) console.log(`     ${String(r.len).padStart(6)} B  ${r.url}`);
  await p.close();
}

await browser.close();

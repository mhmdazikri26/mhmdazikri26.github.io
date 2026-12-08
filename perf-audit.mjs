/* Lighthouse untuk halaman statis: performa, aksesibilitas, praktik terbaik, SEO.
 * Pakai: node perf-audit.mjs [baseUrl]
 */
import { requireServer } from './need-server.mjs';
import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';
import fs from 'node:fs';

const BASE = (process.argv[2] || 'http://127.0.0.1:8811/').replace(/\?$/, '');
await requireServer(BASE);
// Homepage diaudit di '/', bukan '/index.html'. Halaman publiknya adalah root,
// dan canonical yang menunjuk ke '/' dinilai BENAR saat URL-nya '/', tapi SALAH
// saat URL-nya '/index.html' ("points to the domain's root URL, instead of an
// equivalent page of content"). Mengaudit '/index.html' membuat seo selalu 92
// padahal situsnya benar — itu bug pengukuran, bukan bug situs.
const PAGES = ['', 'catatan.html', '404.html'];

const chrome = await chromeLauncher.launch({
  chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'],
});

const rows = [];
for (const page of PAGES) {
  const url = BASE.replace(/\/?$/, '/') + page;
  const res = await lighthouse(url, {
    port: chrome.port,
    output: 'json',
    logLevel: 'error',
    onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
    formFactor: 'mobile',
    screenEmulation: { mobile: true, width: 412, height: 823, deviceScaleFactor: 1.75, disabled: false },
  });

  const c = res.lhr.categories;
  const a = res.lhr.audits;
  const m = (id) => (a[id] ? a[id].numericValue : null);
  const s = (id) => (a[id] && a[id].displayValue ? a[id].displayValue : '');

  rows.push({
    page: page || '/',
    perf: Math.round(c.performance.score * 100),
    a11y: Math.round(c.accessibility.score * 100),
    bp: Math.round(c['best-practices'].score * 100),
    seo: Math.round(c.seo.score * 100),
    fcp: s('first-contentful-paint'),
    lcp: s('largest-contentful-paint'),
    tbt: s('total-blocking-time'),
    cls: s('cumulative-layout-shift'),
    si: s('speed-index'),
    bytes: m('total-byte-weight'),
    reqs: m('network-requests'),
  });

  const label = (page || '/').padEnd(14);
  console.log(
    `${label} perf=${rows.at(-1).perf} a11y=${rows.at(-1).a11y} bp=${rows.at(-1).bp} seo=${rows.at(-1).seo}  ` +
      `LCP=${rows.at(-1).lcp} TBT=${rows.at(-1).tbt} CLS=${rows.at(-1).cls} bytes=${Math.round(m('total-byte-weight') / 1024)}KB`,
  );

  // Kalau ada kategori <100, cetak audit MANA yang gagal. Tanpa ini, angka
  // seperti "seo=92" tidak bisa ditindaklanjuti karena sebabnya tak terlihat.
  const catMap = { performance: 'perf', accessibility: 'a11y', 'best-practices': 'bp', seo: 'seo' };
  for (const [catId, short] of Object.entries(catMap)) {
    const cat = c[catId];
    if (!cat || cat.score === 1) continue;
    const failing = cat.auditRefs
      .map((ref) => ({ ref, audit: a[ref.id] }))
      .filter((x) => x.audit && x.audit.score !== null && x.audit.score < 1);
    if (!failing.length) continue;
    console.log(`   ${short}=${Math.round(cat.score * 100)} gagal karena:`);
    for (const { ref, audit } of failing) {
      console.log(`      - ${ref.id} (weight ${ref.weight}): ${audit.title}${audit.displayValue ? ' [' + audit.displayValue + ']' : ''}`);
      if (audit.explanation) console.log(`        sebab: ${audit.explanation}`);
      const items = audit.details && audit.details.items;
      if (items && items.length) {
        for (const it of items.slice(0, 2)) {
          const brief = JSON.stringify(it).slice(0, 150);
          console.log(`          item: ${brief}`);
        }
      }
    }
  }

  // temuan yang benar-benar berdampak
  const opps = Object.values(a)
    .filter((x) => x.details && x.details.type === 'opportunity' && x.numericValue > 100)
    .sort((x, y) => y.numericValue - x.numericValue)
    .slice(0, 5);
  for (const o of opps) {
    console.log(`   - ${o.title}: ~${Math.round(o.numericValue)} ms — ${o.displayValue || ''}`);
  }
}

await chrome.kill();
fs.writeFileSync('.perf.json', JSON.stringify(rows, null, 1));
const worst = Math.min(...rows.map((r) => r.perf));
console.log(`\nperf terendah: ${worst}`);
process.exit(worst >= 90 ? 0 : 1);

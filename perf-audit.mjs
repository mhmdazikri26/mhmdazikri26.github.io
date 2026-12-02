/* Lighthouse untuk halaman statis: performa, aksesibilitas, praktik terbaik, SEO.
 * Pakai: node perf-audit.mjs [baseUrl]
 */
import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';
import fs from 'node:fs';

const BASE = (process.argv[2] || 'http://127.0.0.1:8811/').replace(/\?$/, '');
const PAGES = ['index.html', 'catatan.html', '404.html'];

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
    page,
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

  console.log(
    `${page.padEnd(14)} perf=${rows.at(-1).perf} a11y=${rows.at(-1).a11y} bp=${rows.at(-1).bp} seo=${rows.at(-1).seo}  ` +
      `LCP=${rows.at(-1).lcp} TBT=${rows.at(-1).tbt} CLS=${rows.at(-1).cls} bytes=${Math.round(m('total-byte-weight') / 1024)}KB`,
  );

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

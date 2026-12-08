/* Kenapa SEO index.html 91 dan bukan 100? Dump audit SEO yang gagal.
 * Pakai: node seo-detail.mjs [url]
 */
import { requireServer } from './need-server.mjs';
import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';

const URL = process.argv[2] || 'https://mhmdazikri26.github.io/';
await requireServer(URL);

const chrome = await chromeLauncher.launch({ chromeFlags: ['--headless=new', '--no-sandbox'] });
const res = await lighthouse(URL, {
  port: chrome.port,
  output: 'json',
  logLevel: 'error',
  formFactor: 'mobile',
  screenEmulation: { mobile: true, width: 412, height: 823, deviceScaleFactor: 1.75, disabled: false },
  onlyCategories: ['seo', 'best-practices'],
});

const c = res.lhr.categories;
console.log(`SEO=${Math.round(c.seo.score * 100)}  BP=${Math.round(c['best-practices'].score * 100)}\n`);

for (const [cat, refs] of Object.entries({ seo: c.seo.auditRefs, bp: c['best-practices'].auditRefs })) {
  for (const ref of refs) {
    const a = res.lhr.audits[ref.id];
    if (!a) continue;
    const score = a.score;
    if (score === null || score === 1) continue;
    console.log(`[${cat}] ${ref.id}  score=${score}  weight=${ref.weight}`);
    console.log(`   ${a.title}`);
    if (a.displayValue) console.log(`   nilai: ${a.displayValue}`);
    if (a.explanation) console.log(`   sebab: ${a.explanation.slice(0, 300)}`);
    const items = a.details && a.details.items;
    if (items && items.length) {
      for (const it of items.slice(0, 5)) {
        console.log(`   item: ${JSON.stringify(it).slice(0, 220)}`);
      }
    }
    console.log();
  }
}

await chrome.kill();

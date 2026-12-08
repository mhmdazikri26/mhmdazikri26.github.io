/* Tangkap audit SEO yang gagal kalau skornya turun. Loop sampai ketemu
 * satu run yang <100, lalu cetak auditnya. Kalau tidak pernah turun,
 * laporkan itu juga.
 * Pakai: node seo-catch.mjs [url] [maxRun]
 */
import { requireServer } from './need-server.mjs';
import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';

const URL = process.argv[2] || 'https://mhmdazikri26.github.io/';
await requireServer(URL);
const MAX = parseInt(process.argv[3] || '6', 10);

let seen = [];
for (let i = 0; i < MAX; i++) {
  const chrome = await chromeLauncher.launch({ chromeFlags: ['--headless=new', '--no-sandbox'] });
  const res = await lighthouse(URL, {
    port: chrome.port,
    output: 'json',
    logLevel: 'error',
    formFactor: 'mobile',
    screenEmulation: { mobile: true, width: 412, height: 823, deviceScaleFactor: 1.75, disabled: false },
    // kondisi HARUS sama dengan perf-audit: 4 kategori (beban lebih berat).
    // Dengan 2 kategori saja, angka 91-92 tidak pernah muncul.
    onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
  });
  await chrome.kill();

  const score = Math.round(res.lhr.categories.seo.score * 100);
  seen.push(score);
  if (score < 100) {
    console.log(`run ${i + 1}: SEO=${score}  <-- TANGKAP`);
    for (const ref of res.lhr.categories.seo.auditRefs) {
      const a = res.lhr.audits[ref.id];
      if (!a || a.score === 1 || a.score === null) continue;
      console.log(`   ${ref.id} score=${a.score}: ${a.title}`);
      if (a.displayValue) console.log(`      nilai: ${a.displayValue}`);
      const it = a.details && a.details.items;
      if (it && it.length) for (const x of it.slice(0, 3)) console.log(`      item: ${JSON.stringify(x).slice(0, 200)}`);
    }
    process.exit(0);
  }
  console.log(`run ${i + 1}: SEO=${score}`);
}
console.log(`\ntidak ada run <100 dalam ${MAX} percobaan. semua: ${seen.join(', ')}`);

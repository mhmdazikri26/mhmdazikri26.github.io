/* Dump audit canonical apa adanya: score, explanation, displayValue, details.
 * Pakai: node canonical-check.mjs [url]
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
  onlyCategories: ['seo'],
});

const a = res.lhr.audits['canonical'];
console.log('url       :', URL);
console.log('finalUrl  :', res.lhr.finalDisplayedUrl || res.lhr.finalUrl);
console.log('score     :', a.score);
console.log('notApplicable:', a.notApplicable);
console.log('displayValue :', a.displayValue);
console.log('explanation  :', a.explanation);
// details tidak ada saat audit LULUS. Dulu ini melempar TypeError, jadi alat
// yang sudah mengukur dengan benar tetap keluar 1 dan terbaca sebagai temuan.
console.log('details      :', a.details ? JSON.stringify(a.details, null, 1).slice(0, 800) : '(tidak ada: audit lulus)');

await chrome.kill();

// 0 = canonical valid, 1 = canonical gagal, 2 = tidak berlaku (mis. noindex)
process.exit(a.score === 1 ? 0 : a.score === 0 ? 1 : 2);

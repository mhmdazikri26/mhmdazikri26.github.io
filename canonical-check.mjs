/* Dump audit canonical apa adanya: score, explanation, displayValue, details.
 * Pakai: node canonical-check.mjs [url]
 */
import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';

const URL = process.argv[2] || 'https://mhmdazikri26.github.io/';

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
console.log('details      :', JSON.stringify(a.details, null, 1).slice(0, 800));

// apa yang dilihat Lighthouse sebagai link canonical
const links = await (async () => {
  const page = await chrome.port;
  return page;
})();
await chrome.kill();

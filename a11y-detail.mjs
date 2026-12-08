/* Detail satu aturan axe: node, atribut, dan alasan. Pakai: node a11y-detail.mjs <ruleId> [baseUrl] */
import { requireServer } from './need-server.mjs';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const RULE = process.argv[2] || 'aria-prohibited-attr';
const BASE = process.argv[3] || 'http://127.0.0.1:8811/';
await requireServer(BASE);
const AXE = fs.readFileSync('node_modules/axe-core/axe.min.js', 'utf8');

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
await page.goto(BASE + 'index.html', { waitUntil: 'networkidle0' });
await page.evaluate(AXE);

const res = await page.evaluate(async (rule) => {
  const r = await window.axe.run(document, {
    runOnly: { type: 'rule', values: [rule] },
    resultTypes: ['violations', 'incomplete', 'passes'],
  });
  const grab = (arr) =>
    arr.flatMap((v) =>
      v.nodes.map((n) => ({
        target: n.target.join(' '),
        html: n.html,
        summary: (n.failureSummary || '').replace(/\s+/g, ' ').trim(),
        any: (n.any || []).map((c) => c.message),
        all: (n.all || []).map((c) => c.message),
        none: (n.none || []).map((c) => c.message),
      })),
    );
  return { violations: grab(r.violations), incomplete: grab(r.incomplete), passCount: r.passes.reduce((a, v) => a + v.nodes.length, 0) };
}, RULE);

console.log(`aturan: ${RULE}`);
console.log(`lolos: ${res.passCount} node`);
for (const k of ['violations', 'incomplete']) {
  if (!res[k].length) continue;
  console.log(`\n${k.toUpperCase()} (${res[k].length} node):`);
  for (const n of res[k]) {
    console.log(`  target : ${n.target}`);
    console.log(`  html   : ${n.html.slice(0, 160)}`);
    if (n.summary) console.log(`  sebab  : ${n.summary.slice(0, 300)}`);
    for (const m of [...n.any, ...n.all, ...n.none].slice(0, 4)) console.log(`     - ${m.slice(0, 200)}`);
  }
}
await browser.close();

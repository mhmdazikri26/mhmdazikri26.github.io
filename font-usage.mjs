/* Font mana yang BENAR-BENAR dipakai render? Enumerasi setiap text node,
 * catat family/weight/style yang terpakai, lalu bandingkan dengan yang diminta
 * ke Google Fonts. Yang diminta tapi tak pernah dipakai = byte terbuang.
 * Pakai: node font-usage.mjs [baseUrl]
 */
import { requireServer } from './need-server.mjs';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = (process.argv[2] || 'http://127.0.0.1:8811/').replace(/\/?$/, '/');
await requireServer(BASE);
const PAGES = ['index.html', 'catatan.html', '404.html'];

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
const used = new Map(); // "Family|weight|style" -> {count, samples}

for (const page of PAGES) {
  const p = await browser.newPage();
  await p.setViewport({ width: 1440, height: 900 });
  await p.goto(BASE + page, { waitUntil: 'networkidle0' });
  await p.evaluate(() => document.fonts.ready);

  const found = await p.evaluate(() => {
    const out = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walk.nextNode())) {
      const t = n.nodeValue.trim();
      if (!t) continue;
      const el = n.parentElement;
      if (!el) continue;
      const cs = getComputedStyle(el);
      // keluarga pertama yang bukan generik = yang benar-benar dipakai
      const fam = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      out.push({ fam, weight: cs.fontWeight, style: cs.fontStyle, size: cs.fontSize, sample: t.slice(0, 22) });
    }
    return out;
  });

  for (const f of found) {
    const key = `${f.fam}|${f.weight}|${f.style}`;
    const e = used.get(key) || { count: 0, samples: [], pages: new Set() };
    e.count++;
    e.pages.add(page);
    if (e.samples.length < 3) e.samples.push(f.sample);
    used.set(key, e);
  }
  await p.close();
}

console.log('=== kombinasi font yang benar-benar dirender ===');
const fams = {};
for (const [key, v] of [...used.entries()].sort()) {
  const [fam, weight, style] = key.split('|');
  console.log(`  ${fam.padEnd(14)} ${String(weight).padEnd(4)} ${style.padEnd(8)} ${String(v.count).padStart(4)} node  contoh: "${v.samples[0]}"`);
  fams[fam] = fams[fam] || new Set();
  fams[fam].add(`${weight}${style === 'italic' ? ' italic' : ''}`);
}

console.log('\n=== ringkasan per keluarga ===');
for (const [fam, set] of Object.entries(fams)) {
  console.log(`  ${fam.padEnd(14)} ${[...set].join(', ')}`);
}

console.log('\n=== yang DIMINTA html ===');
const req = 'DM Mono 400,500 · Literata 400,600 + italic 400 · Public Sans 400,500,600';
console.log('  ' + req);

await browser.close();

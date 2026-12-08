/* Proof the a11y gate bites: inject known WCAG faults into a copy of the page
 * and confirm axe flags them. Tanpa ini, "0 violations" tidak membuktikan apa pun.
 * Pakai: node a11y-bite.mjs [baseUrl]
 */
import { requireServer } from './need-server.mjs';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = process.argv[2] || 'http://127.0.0.1:8811/';
await requireServer(BASE);
const AXE = fs.readFileSync('node_modules/axe-core/axe.min.js', 'utf8');

const CASES = [
  {
    label: 'img tanpa alt',
    html: '<img src="/preview.png" width="40" height="20">',
    expect: 'image-alt',
  },
  {
    label: 'kontras teks rendah',
    html: '<p style="color:#c9ccd1;background:#f1f3f6;font-size:16px">teks pucat</p>',
    expect: 'color-contrast',
  },
  {
    label: 'heading melompati level',
    html: '<h5>langsung h5</h5>',
    expect: 'heading-order',
  },
  {
    label: 'tombol tanpa nama',
    html: '<button></button>',
    expect: 'button-name',
  },
  {
    label: 'form input tanpa label',
    html: '<input type="text" name="x">',
    expect: 'label',
  },
];

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
await page.goto(BASE + 'index.html', { waitUntil: 'networkidle0' });

let bad = 0;
for (const c of CASES) {
  const found = await page.evaluate(
    async (axeSrc, injectHtml) => {
      // jalankan axe pada dokumen bersih dulu, lalu dengan injeksi
      const host = document.createElement('div');
      host.id = 'probe-probe';
      host.setAttribute('data-probe', '1');
      host.innerHTML = injectHtml;
      document.querySelector('main').appendChild(host);

      if (!window.axe) {
        const s = document.createElement('script');
        s.textContent = axeSrc;
        document.head.appendChild(s);
      }
      const r = await window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] },
      });
      host.remove();
      return r.violations.map((v) => ({ id: v.id, nodes: v.nodes.length }));
    },
    AXE,
    c.html,
  );

  const hit = found.find((v) => v.id === c.expect);
  const ok = !!hit;
  if (!ok) bad++;
  console.log(
    `${ok ? 'CAUGHT  ' : 'LEWAT   '}${c.label} -> ${c.expect}${hit ? ` (${hit.nodes} node)` : ` (tidak terdeteksi; terlihat: ${found.map((f) => f.id).join(', ') || 'kosong'})`}`,
  );
}

await browser.close();
console.log(`\n${CASES.length - bad}/${CASES.length} cacat sengaja tertangkap`);
process.exit(bad ? 1 : 0);

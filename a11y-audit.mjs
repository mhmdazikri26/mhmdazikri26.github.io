/* Audit aksesibilitas pakai axe-core 4.14 di ketiga halaman, termasuk 404 dari path dalam.
 * Butuh server lokal. Pakai: node a11y-audit.mjs [baseUrl]
 */
import { requireServer } from './need-server.mjs';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = process.argv[2] || 'http://127.0.0.1:8811/';
await requireServer(BASE);
const AXE = fs.readFileSync('node_modules/axe-core/axe.min.js', 'utf8');

// 404 disajikan untuk path apa pun: uji dari path dalam, bukan cuma /404.html
const TARGETS = [
  ['index.html', BASE + 'index.html'],
  ['catatan.html', BASE + 'catatan.html'],
  ['404.html', BASE + '404.html'],
  ['404 dari path dalam', BASE + 'riset/hipotesis/lama', 404],
];

const IMPACT_RANK = { critical: 0, serious: 1, moderate: 2, minor: 3 };

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--hide-scrollbars'],
});

let total = 0;
const report = [];

for (const [label, url, expectStatus] of TARGETS) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  let status = null;
  page.on('response', (r) => {
    if (r.url() === url || r.url() === url.replace(/\/$/, '')) status = r.status();
  });
  const resp = await page.goto(url, { waitUntil: 'networkidle0' });
  const got = resp ? resp.status() : status;

  await page.evaluate(AXE);
  const res = await page.evaluate(async () => {
    const r = await window.axe.run(document, {
      resultTypes: ['violations', 'incomplete'],
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] },
    });
    return {
      violations: r.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        help: v.help,
        nodes: v.nodes.length,
        sample: v.nodes.slice(0, 2).map((n) => ({
          target: n.target.join(' '),
          html: (n.html || '').slice(0, 120),
          fail: (n.failureSummary || '').split('\n').slice(0, 2).join(' ').slice(0, 160),
        })),
      })),
      incomplete: r.incomplete.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
    };
  });

  const label404 = /path dalam/.test(label);
  const statusOk = label404 ? got === 404 : got === 200;

  // axe menaruh sebagian temuan di `incomplete` karena "butuh manusia". Untuk dua aturan ini
  // pesannya sudah pasti cacat (nama aksesibel tidak akan pernah sampai ke AT), jadi hitung gagal.
  const HARD_INCOMPLETE = ['aria-prohibited-attr'];
  const hard = res.incomplete.filter((i) => HARD_INCOMPLETE.includes(i.id) && i.nodes > 0);
  const soft = res.incomplete.filter((i) => !HARD_INCOMPLETE.includes(i.id));

  total += res.violations.length + hard.length;
  report.push({ label, url, status: got, statusOk, hardIncomplete: hard, ...res, incomplete: soft });

  console.log(`\n### ${label}  (HTTP ${got}${statusOk ? '' : ' — SALAH, harusnya ' + (label404 ? 404 : 200)})`);
  if (!res.violations.length) {
    console.log('  pelanggaran: 0');
  } else {
    for (const v of res.violations.sort((a, b) => IMPACT_RANK[a.impact] - IMPACT_RANK[b.impact])) {
      console.log(`  [${v.impact}] ${v.id} — ${v.nodes} node — ${v.help}`);
      for (const s of v.sample) console.log(`      ${s.target}: ${s.fail}`);
    }
  }
  if (hard.length) {
    for (const h of hard) console.log(`  [GAGAL] ${h.id} — ${h.nodes} node (nama aksesibel tidak akan sampai ke AT)`);
  }
  if (soft.length) {
    console.log('  perlu tinjauan manual: ' + soft.map((i) => `${i.id}(${i.nodes})`).join(', '));
  }

  await page.close();
}

await browser.close();
// A11Y_JSON=path menyimpan laporan lengkap; tanpa itu laporan hanya di temp dan dihapus.
if (process.env.A11Y_JSON) {
  fs.writeFileSync(process.env.A11Y_JSON, JSON.stringify(report, null, 1));
  console.log(`laporan: ${process.env.A11Y_JSON}`);
}
const statusBad = report.filter((r) => !r.statusOk).length;
console.log(`\nTOTAL pelanggaran: ${total} · status salah: ${statusBad} · halaman: ${report.length}`);
process.exit(total || statusBad ? 1 : 0);

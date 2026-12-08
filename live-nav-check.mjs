/* Verifikasi produksi: nav tetap benar setelah .nav__meta dipindah. */
import puppeteer from 'puppeteer-core';
import { requireServer } from './need-server.mjs';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
// Bisa di-override supaya nav diuji di localhost SEBELUM deploy, bukan
// sesudah. Dulu URL produksi ditanam mati sehingga argumen apa pun diabaikan.
const BASE = (process.argv[2] || 'https://mhmdazikri26.github.io/').replace(/\/?$/, '/');
await requireServer(BASE);
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });

for (const [page, w] of [['index.html', 1440], ['index.html', 375], ['catatan.html', 1440], ['404.html', 1440]]) {
  const p = await browser.newPage();
  await p.setViewport({ width: w, height: 900 });
  const r = await p.goto(BASE + page, { waitUntil: 'networkidle0' });
  const info = await p.evaluate(() => {
    const nav = document.querySelector('.nav');
    const meta = document.querySelector('.nav__meta');
    const links = document.querySelector('.nav__links');
    const navEls = [...document.querySelectorAll('.nav > *')].map((e) => e.className || e.tagName);
    const lr = links ? links.getBoundingClientRect() : null;
    return {
      status: 'n/a',
      navChildren: navEls,
      metaInLinks: links ? links.contains(meta) : null,
      metaText: meta ? meta.textContent.trim() : null,
      linkCount: links ? links.querySelectorAll('a').length : 0,
      navH: nav ? Math.round(nav.getBoundingClientRect().height) : null,
      linksRight: lr ? Math.round(lr.right) : null,
      vw: innerWidth,
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
  console.log(
    `${page}@${w}  HTTP ${r.status()}  navH=${info.navH}  anak: ${info.navChildren.join(' | ')}  ` +
      `meta di dalam links=${info.metaInLinks}  tautan=${info.linkCount}  linksRight=${info.linksRight}/${info.vw}  overflow=${info.overflow}`,
  );
  await p.close();
}
await browser.close();

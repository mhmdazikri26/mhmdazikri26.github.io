/* Server yang meniru GitHub Pages: path tak dikenal -> isi 404.html dengan status 404.
 * Pakai: node serve-gh.mjs [port]
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || 8811);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.mjs': 'text/javascript; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  // GitHub Pages menyajikan ini dengan tipe yang benar. Tanpa pemetaan di sini,
  // emulator memberi application/octet-stream dan pengukuran lokal menipu.
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.ico': 'image/x-icon',
};

const serve = (res, file, status = 200) => {
  const body = fs.readFileSync(file);
  res.writeHead(status, {
    'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
    'Content-Length': body.length,
  });
  res.end(body);
};

http
  .createServer((req, res) => {
    let rel = decodeURIComponent(req.url.split('?')[0]);
    if (rel === '/') rel = '/index.html';
    const file = path.join(ROOT, rel.replace(/^\/+/, '').replace(/\//g, path.sep));
    // cegah path traversal
    if (!path.resolve(file).startsWith(path.resolve(ROOT))) {
      res.writeHead(403).end('forbidden');
      return;
    }
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
      serve(res, path.join(ROOT, '404.html'), 404);
      return;
    }
    serve(res, file);
  })
  .listen(PORT, '127.0.0.1', () => console.log(`serve-gh: http://127.0.0.1:${PORT}/`));

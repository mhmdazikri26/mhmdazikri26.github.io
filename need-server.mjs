/* Cek server hidup sebelum mengukur.
 *
 * Tanpa ini, server mati terbaca sebagai "gagal" (exit 1) atau lebih buruk
 * "lulus" (perf=0, bytes=NaN). Keduanya menyembunyikan fakta bahwa tidak ada
 * yang diukur. exit 9 = tak terukur, exit 1 = terukur dan gagal.
 *
 * Pakai: import { requireServer } from './need-server.mjs';
 *        await requireServer(BASE);
 */
export async function requireServer(base) {
  const url = new URL('index.html', base).href;
  let res;
  try {
    res = await fetch(url, { method: 'GET' });
  } catch (err) {
    console.error(`server tidak hidup di ${base} (${err.cause?.code || err.message}). Jalankan: npm run serve`);
    process.exit(9);
  }
  if (!res.ok) {
    console.error(`server menjawab ${res.status} untuk ${url}. Jalankan: npm run serve`);
    process.exit(9);
  }
  await res.arrayBuffer().catch(() => {});
}

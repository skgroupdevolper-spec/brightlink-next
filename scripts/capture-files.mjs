// Fills in the website copy (read only): every file the saved pages and CSS point to on the site itself
// (pictures, PDFs, fonts, icons, original pictures behind /_next/image) that the copy does not have yet.
import fs from 'node:fs';
import path from 'node:path';

const SITE = (process.env.SITE || 'https://brightlink.ae').replace(/\/+$/, '');
const DIR = process.argv[2] || 'out';
const HOST = new URL(SITE).host;
const ASSETS = path.join(DIR, 'assets', HOST);

const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);
const want = new Set(['/favicon.ico', '/icon.png', '/apple-icon.png', '/robots.txt', '/manifest.webmanifest', '/site.webmanifest']);
const FILE = /\.(png|jpe?g|webp|svg|gif|avif|ico|pdf|css|woff2?|ttf|otf|mp4|webm|json|webmanifest|txt)$/i;
const add = (u) => {
  if (!u || !u.startsWith('/') || u.startsWith('//')) return;
  const clean = u.split('#')[0].split('?')[0];
  if (FILE.test(clean)) want.add(clean);
};
for (const f of [...walk(path.join(DIR, 'pages')), ...walk(path.join(DIR, 'server-html'))].filter((f) => f.endsWith('.html'))) {
  const h = fs.readFileSync(f, 'utf8');
  for (const m of h.matchAll(/(?:src|href|srcSet|srcset|content|poster|data-src)="([^"]+)"/g)) for (const part of m[1].split(',')) add(part.trim().split(' ')[0]);
  for (const m of h.matchAll(/\/_next\/image\?url=([^&"]+)/g)) add(decodeURIComponent(m[1].replace(/&amp;/g, '&')));
  for (const m of h.matchAll(/url\((['"]?)(\/[^)'"]+)\1\)/g)) add(m[2]);
}
for (const f of walk(ASSETS).filter((f) => f.endsWith('.css'))) for (const m of fs.readFileSync(f, 'utf8').matchAll(/url\((['"]?)(\/[^)'"]+)\1\)/g)) add(m[2]);

let got = 0, have = 0;
const failed = [];
for (const u of want) {
  const dst = path.join(ASSETS, decodeURIComponent(u));
  if (fs.existsSync(dst)) { have++; continue; }
  try {
    const r = await fetch(SITE + u);
    if (!r.ok) { failed.push(`${r.status} ${u}`); continue; }
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.writeFileSync(dst, Buffer.from(await r.arrayBuffer()));
    got++;
  } catch (e) { failed.push(`ERR ${u} ${e.message}`); }
}
console.log(`referenced: ${want.size}, already there: ${have}, fetched now: ${got}, not available: ${failed.length}`);
for (const f of failed.slice(0, 50)) console.log('  ' + f);

// Read only: every file our pages, menus and sections (site/public, all languages) point to that is not in
// site/public is fetched from brightlink.ae into <out>/ with the same path.
import fs from 'node:fs';
import path from 'node:path';
const SITE = 'https://brightlink.ae';
const OUT = process.argv[2] || 'missing';
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const FILE = /\.(png|jpe?g|webp|svg|gif|avif|ico|pdf|woff2?|ttf|otf|mp4|webm)$/i;
const want = new Set();
const add = (u) => {
  const p = (u || '').trim().split(' ')[0].split('#')[0].split('?')[0];
  if (p.startsWith('/') && !p.startsWith('//') && FILE.test(p) && !fs.existsSync('site/public' + decodeURIComponent(p)) && !fs.existsSync('public' + decodeURIComponent(p))) want.add(p);
};
for (const f of walk('site/public').filter((f) => /\.(html|css|js|json)$/.test(f))) {
  const h = fs.readFileSync(f, 'utf8');
  for (const m of h.matchAll(/(?:src|href|srcSet|srcset|content|poster|data-src)=\\?"([^"\\]+)/g)) m[1].split(',').forEach(add);
  for (const m of h.matchAll(/\/_next\/image\?url=([^&"\\]+)/g)) add(decodeURIComponent(m[1]));
  for (const m of h.matchAll(/url\((?:&quot;|['"])?(\/[^)'"&]+)/g)) add(m[1]);
  for (const m of h.matchAll(/["'(](\/(?:images|img|assets|media|uploads|icons|brand)\/[^"')\s]+)/g)) add(m[1]);
}
let got = 0; const failed = [];
for (const u of want) {
  try {
    const r = await fetch(SITE + u);
    if (!r.ok) { failed.push(r.status + ' ' + u); continue; }
    const dst = path.join(OUT, decodeURIComponent(u));
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.writeFileSync(dst, Buffer.from(await r.arrayBuffer()));
    got++;
  } catch (e) { failed.push('ERR ' + u); }
}
console.log(`missing: ${want.size}, fetched: ${got}, not on brightlink.ae: ${failed.length}`);
failed.forEach((x) => console.log('  ' + x));

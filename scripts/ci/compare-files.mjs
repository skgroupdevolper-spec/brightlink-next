// Every page and file of the website (all 10 languages) must come back from the new app exactly as the
// finished file in site/public, byte for byte, at the address the old server used:
//   /index.html -> /, /ar/index.html -> /ar/, /blog/x.html -> /blog/x, css/js/images as they are.
// Pages get one change: the header's account icon and menu (src/lib/vs/header-core.ts), the same function is used here.
// Usage: node --experimental-strip-types scripts/ci/compare-files.mjs http://localhost:3000
import fs from 'fs';
import path from 'path';
const { siteHeader, siteScript, siteSitemap } = await import('../../src/lib/vs/header-core.ts');

const BASE = process.argv[2] || 'http://localhost:3000';
const ROOT = path.join(process.cwd(), 'site', 'public');
const TEXT = /\.(html|css|js|svg|xml|txt|json)$/i;
// only shown to a signed-in client / with a valid login link (otherwise sent to /portal-login)
const SKIP = new Set(['/portal', '/portal-reset']);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const fp = path.join(dir, e.name);
    if (e.isDirectory()) walk(fp, out);
    else if (TEXT.test(e.name)) out.push(fp);
  }
  return out;
}
function urlOf(fp) {
  let rel = '/' + path.relative(ROOT, fp).split(path.sep).join('/');
  if (!rel.endsWith('.html')) return rel;
  rel = rel.slice(0, -5);
  if (rel === '/index') return '/';
  if (rel.endsWith('/index')) return rel.slice(0, -5);
  return rel;
}

const files = walk(ROOT).filter((f) => !SKIP.has(urlOf(f)));
let ok = 0;
const bad = [];
const queue = [...files];
async function worker() {
  while (queue.length) {
    const fp = queue.shift();
    const url = urlOf(fp);
    try {
      const r = await fetch(BASE + url, { redirect: 'manual' });
      const got = Buffer.from(await r.arrayBuffer());
      let want = fs.readFileSync(fp);
      if (url === '/sitemap.xml') want = Buffer.from(siteSitemap(want.toString('utf8')), 'utf8');
      if (url === '/js/apply.js') want = Buffer.from(siteScript(url, want.toString('utf8')), 'utf8');
      if (fp.endsWith('.html')) {
        const lang = (url.match(/^\/(ar|ru|de|es|fr|tr|zh|ur|hi)(\/|$)/) || [])[1] || 'en';
        want = Buffer.from(siteHeader(want.toString('utf8'), lang), 'utf8');
      }
      if (r.status === 200 && got.equals(want)) ok++;
      else bad.push(`${url} -> ${r.status}${r.status === 200 ? ` (${got.length} bytes, file ${want.length})` : ''}`);
    } catch (e) {
      bad.push(`${url} -> ${e.message}`);
    }
  }
}
await Promise.all(Array.from({ length: 12 }, worker));
const html = files.filter((f) => f.endsWith('.html')).length;
console.log(`${ok}/${files.length} files identical (${html} pages in all languages)`);
if (bad.length) {
  console.log(bad.slice(0, 40).join('\n'));
  console.log(`::error title=Pages differ::${bad.length} of ${files.length} files are not identical, first: ${bad[0]}`);
  process.exit(1);
}

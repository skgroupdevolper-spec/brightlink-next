// Every page of the website (all languages, from the sitemap) and every link and picture on the English pages,
// checked on the running app. Prints what fails; exits 1 if anything is broken.
const BASE = process.argv[2] || 'http://localhost:3000';
const conc = async (items, n, fn) => { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } })); return out; };
const head = async (u) => { try { const r = await fetch(u, { redirect: 'manual' }); return r.status; } catch (e) { return 'ERR ' + e.message; } };
const sm = await (await fetch(BASE + '/sitemap.xml')).text();
const locs = [...new Set([...sm.matchAll(/<loc>https?:\/\/[^/<]+([^<]*)<\/loc>/g)].map((m) => m[1] || '/'))];
console.log('sitemap pages:', locs.length);
const bad = [];
const st = await conc(locs, 16, async (p) => [p, await head(BASE + p)]);
for (const [p, s] of st) if (s !== 200) bad.push(`page ${p} -> ${s}`);
// links and pictures of the English pages
const en = locs.filter((p) => /^\/en(\/|$)/.test(p));
const refs = new Map();
await conc(en, 12, async (p) => {
  const h = await (await fetch(BASE + p)).text();
  for (const m of h.matchAll(/\s(?:href|src)="(\/[^"#?]*)/g)) {
    const u = m[1];
    if (/^\/(api|_next)\//.test(u) || u.startsWith('//')) continue;
    if (!refs.has(u)) refs.set(u, p);
  }
  if (!h.includes('id="chatBtn"')) bad.push(`no chat on ${p}`);
  if (!h.includes('/portal/apply')) bad.push(`no Apply now on ${p}`);
  if (/Dubai Visa Portal|dubaivisaportal/i.test(h)) bad.push(`old brand text on ${p}`);
});
console.log('links and files on English pages:', refs.size);
const rs = await conc([...refs.keys()], 16, async (u) => [u, await head(BASE + u)]);
for (const [u, s] of rs) if (!(s === 200 || s === 307 || s === 308 || s === 302)) bad.push(`link ${u} -> ${s} (on ${refs.get(u)})`);
// redirects must end on a page
for (const [u, s] of rs) if (s === 308 || s === 307 || s === 302) { const r = await fetch(BASE + u); if (r.status !== 200) bad.push(`link ${u} -> redirect ends ${r.status} (on ${refs.get(u)})`); }
console.log(bad.length ? 'PROBLEMS:\n' + bad.slice(0, 300).join('\n') : 'all good');
process.exit(bad.length ? 1 : 0);

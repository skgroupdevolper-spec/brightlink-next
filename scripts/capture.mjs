// Reads the live website (read only): every page of the chosen languages, as the browser shows it after
// loading, plus the server's own HTML, and every file the pages use (CSS, JS, fonts, pictures).
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const SITE = (process.env.SITE || 'https://brightlink.ae').replace(/\/+$/, '');
const LANGS = (process.env.LANGS || 'en').split(',').map((s) => s.trim()).filter(Boolean);
const OUT = process.argv[2] || 'out';
const host = new URL(SITE).host;

const save = (rel, data) => {
  const f = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, data);
};
// decoded (Cyrillic, Arabic… as letters): the encoded form can be longer than a folder name may be
const dec = (p) => { try { return decodeURIComponent(p); } catch { return p; } };
const pageFile = (p) => `pages${p === '/' ? '' : dec(p).replace(/\/+$/, '')}/index.html`;
const assetFile = (u) => {
  const x = new URL(u);
  const q = x.search ? '__' + x.search.slice(1).replace(/[^a-zA-Z0-9=._-]/g, '_').slice(0, 80) : '';
  return `assets/${x.host}${decodeURIComponent(x.pathname)}${q}`.replace(/\/$/, '/index');
};

const sm = await (await fetch(`${SITE}/sitemap.xml`)).text();
let urls = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const pages = [...new Set(urls.map((u) => new URL(u).pathname))].filter((p) => LANGS.includes('all') || LANGS.includes(p.split('/')[1]));
console.log(`pages to read: ${pages.length} (${LANGS.join(',')})`);

const assets = new Map();
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
ctx.on('response', async (r) => {
  try {
    const u = r.url();
    if (!/^https?:/.test(u) || r.status() !== 200) return;
    const t = r.request().resourceType();
    if (!['stylesheet', 'script', 'image', 'font', 'media'].includes(t)) return;
    if (assets.has(u)) return;
    assets.set(u, t);
    save(assetFile(u), await r.body());
  } catch {}
});

const report = [];
let i = 0;
async function one(p) {
  const page = await ctx.newPage();
  const url = SITE + p;
  try {
    const raw = await fetch(url, { redirect: 'manual' });
    const rawHtml = raw.status === 200 ? await raw.text() : '';
    if (rawHtml) save(`server-html${dec(p)}/index.html`.replace('//', '/'), rawHtml);
    const res = await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(800);
    // scroll so that lazy pictures load too
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } window.scrollTo(0, 0); });
    await page.waitForTimeout(500);
    save(pageFile(p), await page.content());
    report.push({ path: p, status: res?.status() ?? 0, raw: raw.status, title: await page.title() });
  } catch (e) {
    report.push({ path: p, error: String(e.message || e).slice(0, 200) });
  } finally {
    await page.close();
    if (++i % 20 === 0) console.log(`${i}/${pages.length}`);
  }
}
const queue = [...pages];
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await one(queue.shift()); }));
await browser.close();

save('report.json', JSON.stringify({ site: SITE, langs: LANGS, at: new Date().toISOString(), pages: report, assets: [...assets].map(([u, t]) => ({ u, t, file: assetFile(u) })) }, null, 1));
save('sitemap.xml', sm);
const bad = report.filter((r) => r.error || r.status !== 200);
console.log(`done: ${report.length} pages, ${assets.size} files, problems: ${bad.length}`);
for (const b of bad.slice(0, 20)) console.log(' ', JSON.stringify(b));

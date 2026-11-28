// Read only: opens the live website's phone menu and each of its sub-menus (Services, Business Setup, Golden Visa)
// and saves how the menu looks ("capture-mobile" branch, mobile.json).
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const SITE = 'https://brightlink.ae';
const OUT = process.argv[2] || 'out';
const LANGS = (process.env.LANGS || 'en,ar,ru,de,es,fr,tr,zh').split(',');
const result = [];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await ctx.route('**/api/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }));
await ctx.route(/google-analytics|googletagmanager|doubleclick|facebook|clarity\.ms|hotjar|tiktok|snapchat|linkedin/, (r) => r.abort());
for (const lang of LANGS) {
  const page = await ctx.newPage();
  try {
    await page.goto(`${SITE}/${lang}`, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(600);
    const open = async () => { await page.evaluate(() => document.querySelector('button[aria-controls="mobile-nav"]').click()); await page.waitForTimeout(500); };
    await open();
    const n = await page.evaluate(() => document.querySelectorAll('#mobile-nav button').length);
    result.push({ lang, step: 'open', html: await page.evaluate(() => document.getElementById('mobile-nav')?.outerHTML || '') });
    for (let i = 0; i < n; i++) {
      const text = await page.evaluate((i) => { const b = document.querySelectorAll('#mobile-nav button')[i]; b.click(); return (b.innerText || '').trim(); }, i);
      await page.waitForTimeout(500);
      const html = await page.evaluate(() => document.getElementById('mobile-nav')?.outerHTML || '');
      // the buttons inside the open sub-menu (back, …)
      const inner = await page.evaluate(() => [...document.querySelectorAll('#mobile-nav button')].map((b) => (b.innerText || b.getAttribute('aria-label') || '').trim()));
      result.push({ lang, step: 'sub', button: i, text, inner, html });
      await page.goto(`${SITE}/${lang}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(400);
      await open();
    }
  } catch (e) {
    result.push({ lang, error: String(e.message || e).slice(0, 200) });
  }
  await page.close();
}
// where the website's own links that are not pages lead (read only: the first answer, no redirects followed)
const links = {};
for (const lang of LANGS) for (const p of ['/golden-visa', '/contacts', '/dubai-golden-visa']) {
  const r = await ctx.request.get(`${SITE}/${lang}${p}`, { maxRedirects: 0 }).catch(() => null);
  links[`/${lang}${p}`] = r ? { status: r.status(), location: r.headers()['location'] || '' } : null;
}
result.push({ links });
await browser.close();
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'mobile.json'), JSON.stringify(result));
console.log(JSON.stringify(links));
console.log(`done: ${result.length}`);

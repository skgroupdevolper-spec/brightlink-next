// Read only: every page of brightlink.ae opened and scrolled, then the final text of every number that counts
// up (class tabular-nums), in page order ("capture-counters" branch, counters.json).
import { chromium } from 'playwright';
import fs from 'node:fs';
const SITE = 'https://brightlink.ae';
const OUT = process.argv[2] || 'out';
const LANGS = (process.env.LANGS || 'en,ar,ru,de,es,fr,tr,zh').split(',');
const sm = await (await fetch(SITE + '/sitemap.xml')).text();
const paths = [...new Set([...sm.matchAll(/<loc>\s*https?:\/\/[^/<]+(\/[^<\s]*)\s*<\/loc>/g)].map((m) => m[1]))].filter((p) => LANGS.includes(p.split('/')[1]));
const browser = await chromium.launch();
const result = {};
let i = 0;
async function worker() {
  while (i < paths.length) {
    const p = paths[i++];
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    await ctx.route(/google-analytics|googletagmanager|doubleclick|facebook|clarity\.ms|hotjar|tiktok|snapchat|linkedin/, (r) => r.abort());
    const page = await ctx.newPage();
    try {
      await page.goto(SITE + p, { waitUntil: 'networkidle', timeout: 60000 });
      await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 150)); } });
      // each number on screen long enough to finish counting
      const n = await page.evaluate(() => document.querySelectorAll('.tabular-nums').length);
      for (let k = 0; k < n; k++) await page.evaluate((k) => { const e = document.querySelectorAll('.tabular-nums')[k]; if (e) e.scrollIntoView({ block: 'center' }); }, k);
      await page.waitForTimeout(3500);
      result[p] = await page.evaluate(() => [...document.querySelectorAll('.tabular-nums')].map((e) => e.innerHTML));
      console.log(p, result[p].length);
    } catch (e) { console.log('ERR', p, String(e.message).slice(0, 80)); }
    await ctx.close();
  }
}
await Promise.all(Array.from({ length: 6 }, worker));
await browser.close();
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(OUT + '/counters.json', JSON.stringify(result));

// Read only: presses every tab of every tab list (FAQ categories, routes…) on the live pages and saves the area
// the tab list controls, as it looks after the press ("capture-tabs-<lang>" branch, tabs.json).
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const SITE = 'https://brightlink.ae';
const OUT = process.argv[2] || 'out';
const LANGS = (process.env.LANGS || 'en').split(',');
const PAGES = (process.env.PAGES || '/,/contact-us,/uae-golden-visa,/uae-golden-visa/family-visa,/uae-golden-visa/dubai-golden-visa,/services,/services/business-setup-in-the-uae,/about-us').split(',');
const result = [];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.route('**/api/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }));
await ctx.route(/google-analytics|googletagmanager|doubleclick|facebook|clarity\.ms|hotjar|tiktok|snapchat|linkedin/, (r) => r.abort());
// the area of a tab list: the nearest parent that also holds the content below the tabs
const AREA = (tl) => { let a = tl.parentElement; for (let k = 0; k < 4 && a && a.children.length < 2; k++) a = a.parentElement; if (a && a.children.length >= 2 && a.querySelectorAll('[role="tab"]').length === tl.querySelectorAll('[role="tab"]').length) { const up = a.parentElement; if (up && up.querySelectorAll('[role="tablist"]').length === 1 && up.innerText.length < a.innerText.length * 3) a = up; } return a; };
for (const lang of LANGS) {
  for (const p0 of PAGES) {
    const p = `/${lang}${p0 === '/' ? '' : p0}`;
    const page = await ctx.newPage();
    try {
      await page.goto(SITE + p, { waitUntil: 'networkidle', timeout: 60000 });
      await page.waitForTimeout(600);
      const lists = await page.evaluate(() => [...document.querySelectorAll('[role="tablist"]')].map((t) => t.querySelectorAll('[role="tab"]').length));
      for (let li = 0; li < lists.length; li++) {
        for (let ti = 0; ti < lists[li]; ti++) {
          const r = await page.evaluate(({ li, ti, AREA }) => {
            const tl = document.querySelectorAll('[role="tablist"]')[li];
            const tab = tl.querySelectorAll('[role="tab"]')[ti];
            tab.scrollIntoView({ block: 'center' });
            tab.click();
            return (tab.innerText || tab.getAttribute('aria-label') || '').trim().slice(0, 80);
          }, { li, ti, AREA: null });
          await page.waitForTimeout(700);
          const html = await page.evaluate(({ li, src }) => { const AREA = eval(src); const tl = document.querySelectorAll('[role="tablist"]')[li]; const a = AREA(tl); return { html: a ? a.outerHTML : '', depth: (() => { let n = 0, x = tl; while (x && x !== a) { x = x.parentElement; n++; } return n; })() }; }, { li, src: AREA.toString() });
          result.push({ lang, page: p, list: li, tab: ti, text: r, depth: html.depth, html: html.html });
          // tab lists inside what this tab shows (Dubai Golden Visa: Conditions / Documents / Steps of each route):
          // each of their tabs too, saved with the tab that is selected above it
          const inner = await page.evaluate(({ li }) => { const all = [...document.querySelectorAll('[role="tablist"]')]; const tl = all[li]; let a = tl.parentElement; for (let k = 0; k < 6 && a; k++, a = a.parentElement) { const ins = all.filter((x, j) => j > li && a.contains(x)); if (ins.length) return ins.map((x) => [all.indexOf(x), x.querySelectorAll('[role="tab"]').length]); } return []; }, { li });
          for (const [il, n] of inner) {
            for (let it = 0; it < n; it++) {
              const t2 = await page.evaluate(({ il, it }) => { const tab = document.querySelectorAll('[role="tablist"]')[il].querySelectorAll('[role="tab"]')[it]; tab.scrollIntoView({ block: 'center' }); tab.click(); return (tab.innerText || '').trim().slice(0, 80); }, { il, it });
              await page.waitForTimeout(600);
              const h2 = await page.evaluate(({ il, src }) => { const AREA = eval(src); const tl = document.querySelectorAll('[role="tablist"]')[il]; const a = AREA(tl); return { html: a ? a.outerHTML : '', depth: (() => { let n = 0, x = tl; while (x && x !== a) { x = x.parentElement; n++; } return n; })() }; }, { il, src: AREA.toString() });
              result.push({ lang, page: p, list: il, tab: it, text: t2, depth: h2.depth, html: h2.html, ctx: r });
            }
            // back to the first inner tab, so the next route starts as on the website
            await page.evaluate(({ il }) => { const tab = document.querySelectorAll('[role="tablist"]')[il].querySelector('[role="tab"]'); if (tab) tab.click(); }, { il });
            await page.waitForTimeout(300);
          }
        }
      }
    } catch (e) {
      result.push({ lang, page: p, error: String(e.message || e).slice(0, 200) });
    } finally {
      await page.close();
    }
  }
}
await browser.close();
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'tabs.json'), JSON.stringify(result));
console.log(`done: ${result.length} tabs; errors: ${result.filter((r) => r.error).length}`);

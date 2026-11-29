// Read only: on the live pages, presses each button inside a page section (tabs, choices of the calculator…)
// and saves how the section looks afterwards ("capture-sections" branch, sections.json).
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const SITE = 'https://brightlink.ae';
const OUT = process.argv[2] || 'out';
const LANGS = (process.env.LANGS || 'en').split(',');
const PAGES = (process.env.PAGES || '/,/contact-us,/uae-golden-visa,/uae-golden-visa/family-visa,/uae-golden-visa/dubai-golden-visa,/services,/services/business-setup-in-the-uae,/about-us,/visaCalculator,/business-setup').split(',');
const result = [];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.route('**/api/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }));
await ctx.route(/google-analytics|googletagmanager|doubleclick|facebook|clarity\.ms|hotjar|tiktok|snapchat|linkedin/, (r) => r.abort());

// the buttons of a section that change it: not in forms, not the FAQ answers, not menus or popups
const LIST = () => [...document.querySelectorAll('section')].map((s, si) => ({ si, n: [...s.querySelectorAll('button')].filter((b) => !b.closest('form') && !b.getAttribute('aria-controls') && !b.getAttribute('aria-haspopup') && b.type !== 'submit').length }));
for (const lang of LANGS) {
  for (const p0 of PAGES) {
    const p = `/${lang}${p0 === '/' ? '' : p0}`;
    const page = await ctx.newPage();
    try {
      await page.goto(SITE + p, { waitUntil: 'networkidle', timeout: 60000 });
      await page.waitForTimeout(700);
      const secs = (await page.evaluate(LIST)).filter((s) => s.n > 0);
      for (const { si, n } of secs) {
        for (let bi = 0; bi < n && bi < 40; bi++) {
          const r = await page.evaluate(({ si, bi }) => {
            const s = document.querySelectorAll('section')[si];
            if (!s) return null;
            const bs = [...s.querySelectorAll('button')].filter((b) => !b.closest('form') && !b.getAttribute('aria-controls') && !b.getAttribute('aria-haspopup') && b.type !== 'submit');
            const b = bs[bi];
            if (!b) return null;
            const before = s.outerHTML;
            b.scrollIntoView({ block: 'center' });
            b.click();
            return { before: before.length, text: (b.innerText || b.getAttribute('aria-label') || '').trim().slice(0, 80) };
          }, { si, bi });
          if (!r) continue;
          await page.waitForTimeout(650);
          if (new URL(page.url()).pathname !== p) { await page.goto(SITE + p, { waitUntil: 'networkidle' }); continue; }
          const after = await page.evaluate((si) => document.querySelectorAll('section')[si]?.outerHTML || '', si);
          if (after.length !== r.before || true) result.push({ lang, page: p, section: si, button: bi, text: r.text, html: after });
          // each press starts from the page as it opens
          await page.goto(SITE + p, { waitUntil: 'networkidle' });
          await page.waitForTimeout(400);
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
fs.writeFileSync(path.join(OUT, 'sections.json'), JSON.stringify(result));
console.log(`done: ${result.length} presses; errors: ${result.filter((r) => r.error).length}`);

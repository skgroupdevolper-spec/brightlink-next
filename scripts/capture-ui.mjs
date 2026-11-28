// Reads the live website's interactive parts (read only): what appears when a menu, the mobile menu,
// the language list or a button is opened. Nothing is sent: forms are never submitted, links are never followed.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const SITE = (process.env.SITE || 'https://brightlink.ae').replace(/\/+$/, '');
const LANGS = (process.env.LANGS || 'en').split(',').map((s) => s.trim()).filter(Boolean);
const PAGES = (process.env.PAGES || '/,/visas/golden-visa,/contact-us,/visaCalculator,/services').split(',');
const OUT = process.argv[2] || 'out-ui';
const save = (rel, data) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); };

const browser = await chromium.launch();
const result = [];
for (const lang of LANGS) {
  for (const [vw, label] of [[{ width: 1440, height: 900 }, 'desktop'], [{ width: 390, height: 844 }, 'mobile']]) {
    const ctx = await browser.newContext({ viewport: vw });
    // never send anything: block form posts and API calls
    await ctx.route('**/api/**', (r) => r.abort());
    for (const p0 of PAGES) {
      const p = `/${lang}${p0 === '/' ? '' : p0}`;
      const page = await ctx.newPage();
      try {
        await page.goto(SITE + p, { waitUntil: 'networkidle', timeout: 60000 });
        await page.waitForTimeout(800);
        // close the cookie notice if it is there
        const n = await page.$$eval('button', (bs) => bs.length);
        for (let i = 0; i < n; i++) {
          const before = await page.evaluate(() => document.body.innerHTML.length);
          const info = await page.evaluate((i) => {
            const b = document.querySelectorAll('button')[i];
            if (!b || b.closest('form') || b.type === 'submit') return null;
            const r = b.getBoundingClientRect();
            if (!r.width || !r.height || getComputedStyle(b).visibility === 'hidden') return null;
            return { text: (b.innerText || b.getAttribute('aria-label') || '').trim().slice(0, 80), label: b.getAttribute('aria-label') || '', controls: b.getAttribute('aria-controls') || '', popup: b.getAttribute('aria-haspopup') || '', expanded: b.getAttribute('aria-expanded') };
          }, i);
          if (!info) continue;
          const urlBefore = page.url();
          const snap = await page.evaluate(() => new Set([...document.body.querySelectorAll('*')].map((e) => e)).size);
          try {
            await page.evaluate((i) => document.querySelectorAll('button')[i].click(), i);
          } catch { continue; }
          await page.waitForTimeout(450);
          if (page.url() !== urlBefore) { await page.goto(SITE + p, { waitUntil: 'networkidle' }); continue; }
          const after = await page.evaluate(() => document.body.innerHTML.length);
          // what appeared: the controlled element, an open dialog, or a listbox
          const got = await page.evaluate((info) => {
            const pick = [];
            if (info.controls) { const el = document.getElementById(info.controls); if (el) pick.push({ how: 'controls', html: el.outerHTML }); }
            document.querySelectorAll('[role="dialog"],[role="listbox"],[role="menu"],[aria-modal="true"]').forEach((el) => {
              if (!/cookie/i.test(el.getAttribute('aria-labelledby') || '')) pick.push({ how: el.getAttribute('role') || 'modal', html: el.outerHTML });
            });
            return pick;
          }, info);
          if (got.length || after !== before) result.push({ lang, view: label, page: p, button: info, delta: after - before, parts: got });
          // close again (Escape, then click the same button if still open)
          await page.keyboard.press('Escape').catch(() => {});
          await page.waitForTimeout(200);
          const still = await page.evaluate((i) => document.querySelectorAll('button')[i]?.getAttribute('aria-expanded'), i);
          if (still === 'true') await page.evaluate((i) => document.querySelectorAll('button')[i].click(), i).catch(() => {});
          await page.waitForTimeout(150);
        }
        save(`full/${label}/${lang}${p0 === '/' ? '/index' : p0}.html`, await page.content());
      } catch (e) {
        result.push({ lang, view: label, page: p, error: String(e.message || e).slice(0, 200) });
      } finally {
        await page.close();
      }
    }
    await ctx.close();
  }
}
await browser.close();
save('ui.json', JSON.stringify(result, null, 1));
console.log(`done: ${result.length} interactions; errors: ${result.filter((r) => r.error).length}`);
const kinds = {};
for (const r of result) for (const p of r.parts || []) kinds[r.view + ' ' + p.how] = (kinds[r.view + ' ' + p.how] || 0) + 1;
console.log(JSON.stringify(kinds));

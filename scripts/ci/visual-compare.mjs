// Side by side: our copy (http://localhost:3000) and the live brightlink.ae (read only), desktop and phone,
// whole pages plus the open menus. Pictures go to <out>/<view>/<name>-{ours,live}.png and a summary.json.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const OURS = process.argv[2] || 'http://localhost:3000';
const LIVE = 'https://brightlink.ae';
const OUT = process.argv[3] || 'compare';
const PAGES = (process.env.PAGES || '/en,/en/services,/en/contact-us,/en/about-us,/en/uae-golden-visa,/ar,/en/visaCalculator').split(',');
const VIEWS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844, isMobile: true, hasTouch: true } };
const browser = await chromium.launch();
const sum = [];
const name = (p) => (p.replace(/^\//, '').replace(/\//g, '_') || 'root');

async function settle(page) {
  // scroll down and back, so the sections that fade in on scroll are shown
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo(0, 0); });
  await page.waitForTimeout(900);
  // the cookie notice and the feedback popup are closed in both, so the pages compare
  await page.evaluate(() => { const h = document.getElementById('cookie-banner-title'); h?.closest('[role="dialog"]')?.remove(); document.getElementById('fb-title')?.closest('[role="dialog"]')?.parentElement?.remove(); });
}
for (const [view, vp] of Object.entries(VIEWS)) {
  for (const [who, base] of [['ours', OURS], ['live', LIVE]]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch });
    // nothing is sent to the live website's forms or statistics
    await ctx.route(/google-analytics|googletagmanager|doubleclick|facebook|clarity\.ms|hotjar|tiktok|snapchat|linkedin/, (r) => r.abort());
    if (who === 'live') await ctx.route('**/api/**', (r) => r.fulfill({ status: 200, body: '{}' }));
    for (const p of PAGES) {
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)));
      try {
        const r = await page.goto(base + p, { waitUntil: 'networkidle', timeout: 60000 });
        await settle(page);
        const dir = path.join(OUT, view); fs.mkdirSync(dir, { recursive: true });
        await page.screenshot({ path: path.join(dir, `${name(p)}-${who}.png`), fullPage: true });
        const info = await page.evaluate(() => ({ h: document.body.scrollHeight, links: document.querySelectorAll('a[href]').length, imgs: [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src).slice(0, 10), hidden: [...document.querySelectorAll('[class*="opacity-0"]')].filter((e) => getComputedStyle(e).opacity === '0' && e.getBoundingClientRect().height > 40).length }));
        sum.push({ view, who, page: p, status: r?.status(), ...info, errors });
        if (p === PAGES[0] && view === 'mobile') {
          await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(400);
          await page.screenshot({ path: path.join(dir, `header-${who}.png`), clip: { x: 0, y: 0, width: vp.width, height: 120 } });
          await page.screenshot({ path: path.join(dir, `screen-${who}.png`) });
        }
        if (p === PAGES[0]) {
          // the menus
          const shots = view === 'desktop' ? ['Toggle Services menu', 'Toggle Golden Visa menu', 'Toggle Business Setup menu', 'Toggle About menu'] : ['Open menu'];
          for (const label of shots) {
            await page.evaluate(() => window.scrollTo(0, 0));
            const b = page.locator(`button[aria-label="${label}"]`).first();
            if (await b.count()) { await b.click().catch(() => {}); await page.waitForTimeout(700); await page.screenshot({ path: path.join(dir, `menu-${label.replace(/\W+/g, '-')}-${who}.png`) }); await page.keyboard.press('Escape'); await b.click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(300); }
          }
          const lb = page.locator('[role="group"] button[aria-haspopup="listbox"]').first();
          if (await lb.count()) { await lb.click().catch(() => {}); await page.waitForTimeout(500); await page.screenshot({ path: path.join(dir, `menu-language-${who}.png`) }); await page.keyboard.press('Escape'); }
          const calc = page.locator('button.fixed[aria-label*="alculator"]').first();
          if (await calc.count()) { await calc.click().catch(() => {}); await page.waitForTimeout(700); await page.screenshot({ path: path.join(dir, `popup-calculators-${who}.png`) }); await page.keyboard.press('Escape'); }
        }
      } catch (e) {
        sum.push({ view, who, page: p, error: String(e.message || e).slice(0, 200) });
      }
      await page.close();
    }
    await ctx.close();
  }
}
// our copy only: forms (empty, then filled and sent), a tab, the phone sub-menu
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const dir = path.join(OUT, 'actions'); fs.mkdirSync(dir, { recursive: true });
  for (const p of ['/en', '/en/about-us', '/en/contact-us']) {
    const page = await ctx.newPage();
    const errors = []; page.on('pageerror', (e) => errors.push(String(e.message)));
    await page.goto(OURS + p, { waitUntil: 'networkidle' });
    await settle(page);
    const n = await page.$$eval('form', (f) => f.length);
    for (let i = 0; i < n; i++) {
      const f = page.locator('form').nth(i);
      await f.scrollIntoViewIfNeeded();
      await f.locator('button[type="submit"]').evaluate((b) => { b.disabled = false; b.click(); });
      await page.waitForTimeout(600);
      await f.screenshot({ path: path.join(dir, `${name(p)}-form${i}-missing.png`) }).catch(() => {});
      for (const inp of await f.locator('input:not([type=hidden]):not([type=checkbox]):not([name=company])').all()) {
        const t = ((await inp.getAttribute('type')) || '') + ((await inp.getAttribute('name')) || '');
        await inp.fill(/email/.test(t) ? 'test@example.com' : /tel|phone/.test(t) ? '501234567' : 'Sara Ahmed').catch(() => {});
      }
      for (const sel of await f.locator('select').all()) { const v = await sel.evaluate((s) => s.value); if (!v || !/^\+/.test(v)) await sel.selectOption({ index: 1 }).catch(() => {}); }
      for (const c of await f.locator('input[type=checkbox]').all()) await c.evaluate((x) => { if (!x.checked) (x.closest('label') || x).click(); });
      await page.waitForTimeout(300);
      await f.screenshot({ path: path.join(dir, `${name(p)}-form${i}-filled.png`) }).catch(() => {});
      await f.locator('button[type="submit"]').evaluate((b) => b.click()).catch(() => {});
      await page.waitForTimeout(1500);
      const sec = page.locator('section').filter({ has: page.locator('form').nth(i) });
      await page.screenshot({ path: path.join(dir, `${name(p)}-form${i}-sent.png`) });
      await page.goto(OURS + p, { waitUntil: 'networkidle' }); await settle(page);
    }
    sum.push({ actions: p, forms: n, errors });
    await page.close();
  }
  const page = await ctx.newPage();
  await page.goto(OURS + '/en/uae-golden-visa/family-visa', { waitUntil: 'networkidle' }); await settle(page);
  const tab = page.locator('section button').filter({ hasText: 'Children' }).first();
  if (await tab.count()) { await tab.evaluate((b) => b.click()); await page.waitForTimeout(1200); await tab.screenshot({ path: path.join(dir, 'tab-before.png') }).catch(() => {}); await page.locator('section').first().screenshot({ path: path.join(dir, 'tab-children.png') }).catch(() => {}); }
  await ctx.close();
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const mp = await m.newPage();
  await mp.goto(OURS + '/en', { waitUntil: 'networkidle' });
  await mp.locator('button[aria-controls="mobile-nav"]').evaluate((b) => b.click()); await mp.waitForTimeout(1500);
  await mp.locator('#mobile-nav button').first().evaluate((b) => b.click()).catch(() => {}); await mp.waitForTimeout(800);
  await mp.screenshot({ path: path.join(dir, 'mobile-services.png') });
  await m.close();
}
await browser.close();
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(sum, null, 1));
for (const s of sum) console.log(JSON.stringify(s));

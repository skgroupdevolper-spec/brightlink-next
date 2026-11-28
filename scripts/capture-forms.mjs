// Read only: fills in the live website's forms and records what each form shows (missing fields, sending, sent, failed).
// Every form request is answered here in the browser (page.route): nothing reaches brightlink.ae's server.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const SITE = 'https://brightlink.ae';
const OUT = process.argv[2] || 'out';
const LANGS = (process.env.LANGS || 'en').split(',');
const PAGES = (process.env.PAGES || '/,/about-us,/contact-us,/services,/uae-golden-visa').split(',');
const save = (rel, data) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); };
const result = [];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
let answer = { status: 200, body: '{"ok":true}' };
let hold = false;
// the form request never leaves the browser; other calls of the page to its server (/api/…) are stopped too
await ctx.route('**/api/**', async (route) => {
  if (hold) await new Promise((r) => setTimeout(r, 1500));
  await route.fulfill({ status: answer.status, contentType: 'application/json', body: answer.body });
});

// no visit or test form reaches the website's statistics or ad accounts
await ctx.route(/google-analytics|googletagmanager|doubleclick|facebook|fbcdn|clarity\.ms|hotjar|tiktok|snapchat|linkedin|bing\.com|yandex/, (r) => r.abort());
const wrap = (form) => form.parentElement?.parentElement || form.parentElement || form;
for (const lang of LANGS) {
  for (const p0 of PAGES) {
    const p = `/${lang}${p0 === '/' ? '' : p0}`;
    const page = await ctx.newPage();
    try {
      await page.goto(SITE + p, { waitUntil: 'networkidle', timeout: 60000 });
      await page.waitForTimeout(800);
      const n = await page.$$eval('form', (f) => f.length);
      for (let i = 0; i < n; i++) {
        const rec = { lang, page: p, form: i, states: {} };
        // the whole section around the form (after sending, the form itself is replaced by a message)
        const sec = await page.evaluate((i) => { const f = document.querySelectorAll('form')[i]; const s = f.closest('section') || f.parentElement; return [...document.querySelectorAll('section')].indexOf(s); }, i);
        rec.section = sec;
        const grab = () => page.evaluate(({ i, sec }) => { const s = sec >= 0 ? document.querySelectorAll('section')[sec] : document.querySelectorAll('form')[i]?.parentElement; return s ? s.outerHTML : ''; }, { i, sec });
        const fresh = async () => { await page.goto(SITE + p, { waitUntil: 'networkidle' }); await page.waitForTimeout(600); };
        const submit = () => page.evaluate((i) => { const f = document.querySelectorAll('form')[i]; f.scrollIntoView(); const b = f.querySelector('button[type="submit"],button:not([type="button"])'); if (b) b.click(); else f.requestSubmit(); }, i);
        const fill = async () => {
          const ins = await page.evaluateHandle((i) => document.querySelectorAll('form')[i], i);
          const fields = await ins.$$('input:not([type="hidden"]):not([type="checkbox"]):not([name="company"]):not([name="website"]), textarea');
          for (const f of fields) {
            const t = ((await f.getAttribute('type')) || '') + ' ' + ((await f.getAttribute('name')) || '') + ' ' + ((await f.getAttribute('placeholder')) || '');
            const v = /mail/i.test(t) ? 'test@example.com' : /phone|tel|contact|whats|номер|телефон|هاتف|電話|电话|telefon|teléfono|téléphone/i.test(t) ? '+971501234567' : 'Test Client';
            await f.fill(v).catch(() => {});
          }
          // tick boxes the way a visitor does: on their label
          await page.evaluate((i) => { document.querySelectorAll('form')[i].querySelectorAll('input[type="checkbox"]').forEach((c) => { if (!c.checked) { const l = c.closest('label') || (c.id && document.querySelector('label[for="' + c.id + '"]')); (l || c).click(); } }); }, i);
          await page.waitForTimeout(150);
          for (const s of await ins.$$('select')) await s.selectOption({ index: 1 }).catch(() => {});
          // a service picker made of buttons
          const pick = await ins.$('[aria-haspopup="listbox"]');
          if (pick) { await pick.click().catch(() => {}); await page.waitForTimeout(250); const o = await page.$('[role="option"]'); if (o) { rec.picker = await page.evaluate(() => document.querySelector('[role="listbox"]')?.outerHTML || ''); await o.click().catch(() => {}); } }
        };
        rec.states.start = await grab();
        await submit(); await page.waitForTimeout(500);
        rec.states.missing = await grab();
        await fresh(); await fill(); rec.states.filled = await grab();
        answer = { status: 200, body: '{"ok":true}' }; hold = true;
        await submit(); await page.waitForTimeout(400); rec.states.sending = await page.evaluate(() => document.body.innerHTML.length) && await grab();
        await page.waitForTimeout(2200); rec.states.sent = await grab();
        hold = false;
        await fresh(); await fill(); answer = { status: 500, body: '{"ok":false}' };
        await submit(); await page.waitForTimeout(1500); rec.states.failed = await grab();
        answer = { status: 200, body: '{"ok":true}' };
        result.push(rec);
        await fresh();
      }
    } catch (e) {
      result.push({ lang, page: p, error: String(e.message || e).slice(0, 200) });
    } finally {
      await page.close();
    }
  }
}
await browser.close();
save('forms.json', JSON.stringify(result, null, 1));
console.log(`done: ${result.length} forms; errors: ${result.filter((r) => r.error).length}`);

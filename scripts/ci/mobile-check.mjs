// Every page on a phone (iPhone size, touch): opened on our site and on brightlink.ae, then checked like a visitor:
//  - nothing wider than the screen, no text cut off at the right edge
//  - the side bar stays out of the way (never on top of an open pop-up, the chat or the phone menu)
//  - the phone menu opens, and its first sub-list opens
//  - the calculator opens, and every choice in it can be tapped (nothing covers it)
//  - every button on the page that reacts on brightlink.ae also reacts here
// Usage: node mobile-check.mjs <our site> <brightlink.ae> <out.md>     (LANGS=en,ar to limit)
import { chromium, devices } from 'playwright';
import fs from 'fs';

const [OURS, LIVE, OUT] = process.argv.slice(2);
const ONLY = (process.env.LANGS || '').split(',').filter(Boolean);
const sm = await (await fetch(OURS + '/sitemap.xml')).text();
let paths = [...new Set([...sm.matchAll(/<loc>\s*https?:\/\/[^/<]+(\/[^<\s]*)\s*<\/loc>/g)].map((m) => m[1]))];
if (ONLY.length) paths = paths.filter((p) => ONLY.includes(p.split('/')[1]));
console.log(paths.length, 'pages');

const browser = await chromium.launch();
const PHONE = { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } };
delete PHONE.defaultBrowserType;

const W = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(url) {
  const ctx = await browser.newContext(PHONE);
  await ctx.addInitScript(() => {
    try { localStorage.setItem('bl_feedback_v1', JSON.stringify({ state: 'done', at: Date.now() })); } catch {}
    // a visitor who already answered the cookie question: the banner stays away, also after a reload
    addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#cookie-banner,[aria-label*="cookie" i],[class*="cookie" i][role="dialog"]{display:none!important}'; document.head.appendChild(s); });
  });
  const page = await ctx.newPage();
  const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => null);
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const s = document.createElement('style'); s.textContent = '#cookie-banner,[aria-label*="cookie" i],[class*="cookie" i][role="dialog"]{display:none!important}'; document.head.appendChild(s); }).catch(() => {});
  return { ctx, page, status: res ? res.status() : 0 };
}

// layout: too wide, text cut off on the right (outside any part that scrolls sideways)
async function layout(page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 140)); }
    scrollTo(0, document.documentElement.scrollHeight);
    await new Promise((r) => setTimeout(r, 1500));
    scrollTo(0, 0);
  });
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const cut = [...document.querySelectorAll('main *, footer *')].filter((e) => {
      if (e.children.length || !(e.textContent || '').trim()) return false;
      const r = e.getBoundingClientRect();
      if (!r.width || r.right <= vw + 2) return false;
      for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
        const cs = getComputedStyle(p);
        if (/auto|scroll|hidden|clip/.test(cs.overflowX) || cs.transform !== 'none' && /translate/.test(p.className)) return false;
        if (+cs.opacity < 0.05) return false;
      }
      return true;
    }).map((e) => e.textContent.trim().slice(0, 40));
    return { wide: document.documentElement.scrollWidth > vw + 1, cut: [...new Set(cut)].slice(0, 5) };
  });
}

// is anything fixed (side bar, chat button…) sitting on top of the open pop-up's choices?
const COVER = () => {
  const dlg = [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].find((d) => d.getClientRects().length);
  if (!dlg) return { open: false };
  const bad = [];
  for (const b of dlg.querySelectorAll('a,button')) {
    const r = b.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > innerHeight) continue;
    for (const [x, y] of [[r.left + 6, r.top + r.height / 2], [r.right - 6, r.top + r.height / 2]]) {
      const t = document.elementFromPoint(Math.min(x, innerWidth - 1), y);
      if (t && !dlg.contains(t)) { bad.push((b.innerText || b.getAttribute('aria-label') || '').trim().slice(0, 30) + ' ← ' + (t.className && t.className.baseVal === undefined ? String(t.className).slice(0, 30) : t.tagName)); break; }
    }
  }
  const dock = document.querySelector('.bl-dock');
  return { open: true, covered: [...new Set(bad)].slice(0, 4), dockShown: !!dock && getComputedStyle(dock).visibility !== 'hidden' && +getComputedStyle(dock).opacity > 0.1 };
};

async function features(page) {
  const out = {};
  // phone menu
  const menu = page.locator('header button[aria-controls="mobile-nav"]').first();
  if (await menu.count()) {
    await menu.tap().catch(() => {});
    await W(900);
    out.menu = await page.evaluate(() => {
      const n = document.getElementById('mobile-nav');
      const dock = document.querySelector('.bl-dock');
      return { open: !!n && n.getClientRects().length > 0, dockShown: !!dock && getComputedStyle(dock).visibility !== 'hidden' && +getComputedStyle(dock).opacity > 0.1 };
    });
    if (out.menu.open) {
      const sub = page.locator('#mobile-nav button').first();
      if (await sub.count()) {
        const before = await page.evaluate(() => document.getElementById('mobile-nav').innerText.length);
        await sub.tap().catch(() => {});
        await W(900);
        out.menu.sub = (await page.evaluate(() => (document.getElementById('mobile-nav') || { innerText: '' }).innerText.length)) !== before;
      }
    }
    await page.keyboard.press('Escape').catch(() => {});
    await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
    await W(1500);
  }
  // calculator from the side bar (ours) or its own button (brightlink.ae)
  const calc = page.locator('.bl-dock-calc, button[aria-label*="calculator" i]:visible').first();
  if (await calc.count()) {
    await calc.tap().catch(() => {});
    // the calculator's content is loaded the first time it opens: give it time
    await page.waitForFunction(() => [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].some((d) => d.getClientRects().length), null, { timeout: 8000 }).catch(() => {});
    await W(600);
    out.calc = await page.evaluate(COVER);
    await page.keyboard.press('Escape').catch(() => {});
    await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
    await W(1500);
  }
  return out;
}

// every button in the page: does tapping it change something?
async function presses(page, url) {
  const out = {};
  const list = await page.evaluate(() => {
    const t = (b) => (b.innerText || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    const seen = new Set();
    return [...document.querySelectorAll('main button')].filter((b) => !b.closest('header,footer,form,[role="dialog"],nav,.bl-dock,template') && b.getClientRects().length && t(b) && !b.disabled)
      .map(t).filter((x) => !seen.has(x) && seen.add(x)).slice(0, 30);
  });
  for (const label of list) {
    const r = await page.evaluate(async (label) => {
      const Wt = (ms) => new Promise((r) => setTimeout(r, ms));
      const t = (b) => (b.innerText || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      const b = [...document.querySelectorAll('main button')].find((x) => t(x) === label && x.getClientRects().length);
      if (!b) return 'gone';
      b.scrollIntoView({ block: 'center' });
      await Wt(700);
      const area = b.closest('section') || document.body;
      const sig = () => document.body.innerText.length + '|' + area.innerText + '|' + [...document.querySelectorAll('[aria-expanded],[aria-selected],[aria-pressed],[aria-checked]')].map((x) => '' + x.getAttribute('aria-expanded') + x.getAttribute('aria-selected') + x.getAttribute('aria-pressed') + x.getAttribute('aria-checked')).join('') + '|' + document.querySelectorAll('[role="dialog"]').length;
      const s0 = sig(); await Wt(600); const s1 = sig();
      if (s0 !== s1) return 'unstable';
      const cls = b.className;
      b.click();
      await Wt(1000);
      const changed = sig() !== s1 || !b.isConnected || b.className !== cls;
      document.querySelectorAll('[role="dialog"]').forEach((d) => d.remove());
      return changed;
    }, label).catch(() => 'error');
    if (r === true || r === false) out[label] = r;
    if (r === 'error') { await page.goto(url, { waitUntil: 'domcontentloaded' }).catch(() => {}); await W(1200); }
  }
  return out;
}

async function check(p) {
  const problems = [];
  const o = await open(OURS + p);
  if (o.status >= 400 || !o.status) { await o.ctx.close(); return [`opens with status ${o.status}`]; }
  const l = await layout(o.page);
  if (l.wide) problems.push('page is wider than the phone screen');
  if (l.cut.length) problems.push('text cut off at the right: ' + l.cut.map((x) => '“' + x + '”').join(', '));
  const f = await features(o.page);
  if (f.menu && !f.menu.open) problems.push('phone menu does not open');
  if (f.menu && f.menu.dockShown) problems.push('side bar shows on top of the open phone menu');
  if (f.menu && f.menu.open && f.menu.sub === false) problems.push('phone menu: first sub-list does not open');
  if (f.calc && !f.calc.open) problems.push('calculator does not open');
  if (f.calc && f.calc.dockShown) problems.push('side bar shows on top of the calculator');
  if (f.calc && f.calc.covered && f.calc.covered.length) problems.push('calculator choices covered: ' + f.calc.covered.join(', '));
  const mine = await presses(o.page, OURS + p);
  await o.ctx.close();
  const lang = p.split('/')[1];
  if (['en', 'ar', 'ru', 'de', 'es', 'fr', 'tr', 'zh'].includes(lang) && LIVE) {
    const lv = await open(LIVE + p);
    if (lv.status && lv.status < 400) {
      const theirs = await presses(lv.page, LIVE + p);
      const dead = Object.keys(theirs).filter((k) => theirs[k] === true && mine[k] === false);
      if (dead.length) problems.push(`${dead.length} buttons react on brightlink.ae but not here: ` + dead.slice(0, 8).map((x) => '“' + x + '”').join(', '));
    }
    await lv.ctx.close();
  }
  return problems;
}

const rows = [];
let i = 0;
async function worker() {
  while (i < paths.length) {
    const p = paths[i++];
    let pr;
    try { pr = await check(p); } catch (e) { pr = ['check failed: ' + String(e.message || e).slice(0, 80)]; }
    rows.push([p, pr]);
    console.log(pr.length ? '✗' : '✓', p, pr.join(' | ').slice(0, 300));
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
await browser.close();
rows.sort((a, b) => a[0].localeCompare(b[0]));
const bad = rows.filter((r) => r[1].length);
let md = `# Phone check (iPhone size)\n\n${rows.length} pages checked, ${bad.length} with something to look at.\n\n`;
for (const [p, pr] of bad) md += `## ${p}\n` + pr.map((x) => `- ${x}`).join('\n') + '\n\n';
if (!bad.length) md += 'All pages fine.\n';
fs.writeFileSync(OUT, md);

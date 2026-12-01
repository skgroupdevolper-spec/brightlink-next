// Every page of the test site, one by one: opened like a visitor, scrolled to the bottom, and checked for
// parts that stay hidden. The pages in brightlink.ae's own languages are also opened on brightlink.ae
// (read only) and every heading seen there must be visible on our copy too.
// Usage: node visible-audit.mjs <our site> <brightlink.ae> <out.md>
import { chromium } from 'playwright';
import fs from 'fs';

const [OURS, LIVE, OUT] = process.argv.slice(2);
const OWN = ['en', 'ar', 'ru', 'de', 'es', 'fr', 'tr', 'zh'];
const ONLY = (process.env.LANGS || '').split(',').filter(Boolean);

const sm = await (await fetch(OURS + '/sitemap.xml')).text();
let paths = [...new Set([...sm.matchAll(/<loc>\s*https?:\/\/[^/<]+(\/[^<\s]*)\s*<\/loc>/g)].map((m) => m[1]))];
if (ONLY.length) paths = paths.filter((p) => ONLY.includes(p.split('/')[1]));
console.log(paths.length, 'pages');

const browser = await chromium.launch();

async function look(url, width = 1366) {
  const ctx = await browser.newContext({ viewport: { width, height: width < 800 ? 780 : 850 }, isMobile: width < 800, hasTouch: width < 800 });
  const page = await ctx.newPage();
  try {
    const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(1200);
    // scroll down like a visitor, so every part that appears on scroll gets its turn
    await page.evaluate(async () => {
      const step = () => new Promise((r) => setTimeout(r, 120));
      for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { window.scrollTo(0, y); await step(); }
      window.scrollTo(0, document.documentElement.scrollHeight);
      // a second, slower pass like a reader (parts that fade in get their time), then a short pause
      await new Promise((r) => setTimeout(r, 800));
      for (let y = 0; y < document.documentElement.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 260)); }
      window.scrollTo(0, document.documentElement.scrollHeight);
      await new Promise((r) => setTimeout(r, 1800));
    });
    await page.waitForTimeout(1800);
    const data = await page.evaluate(() => {
      const shown = (e) => {
        if (e.closest('template,[hidden],dialog:not([open]),[aria-hidden="true"]')) return false;
        const r = e.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) return false;
        for (let p = e; p && p !== document.body; p = p.parentElement) {
          const s = getComputedStyle(p);
          if (+s.opacity <= 0.05 || s.visibility === 'hidden' || s.display === 'none') return false;
        }
        return true;
      };
      const norm = (t) => (t || '').replace(/\s+/g, ' ').trim();
      // headings of the page (not the menus or pop-ups)
      const heads = [...document.querySelectorAll('main h1, main h2, main h3, footer h2, footer h3, footer h4, body > div h1, body > div h2, body > div h3')]
        .filter((h) => !h.closest('header, nav, [role=dialog]'))
        .map((h) => ({ t: norm(h.textContent).slice(0, 80), v: shown(h) }))
        .filter((h) => h.t.length > 2);
      // blocks with text that are still invisible after scrolling
      const hidden = [...document.querySelectorAll('body *')].filter((e) => {
        if (e.closest('template,[hidden],dialog:not([open]),header,nav,[role=dialog],.bl-dock')) return false;
        const s = getComputedStyle(e);
        if (!(+s.opacity <= 0.05 || s.visibility === 'hidden')) return false;
        const r = e.getBoundingClientRect();
        if (r.width < 60 || r.height < 20) return false;
        const t = norm(e.innerText);
        if (t.length < 20) return false;
        for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
          const ps = getComputedStyle(p);
          if (+ps.opacity <= 0.05 || ps.visibility === 'hidden') return false;
        }
        return true;
      }).map((e) => norm(e.innerText).slice(0, 70));
      // every visible piece of text (outside the menus), to compare with brightlink.ae
      const texts = [];
      const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = tw.nextNode(); n; n = tw.nextNode()) {
        const t = norm(n.textContent);
        if (t.length < 4 || !/[\p{L}\d]/u.test(t)) continue;
        const e = n.parentElement;
        if (!e || e.closest('script,style,noscript,header,nav,[role=dialog]')) continue;
        if (shown(e)) texts.push(t.slice(0, 90));
      }
      // pictures: the ones that fail to load, and how many are shown
      const imgs = [...document.querySelectorAll('img')].filter((im) => !im.closest('header,nav,template,[role=dialog]') && shown(im));
      const broken = imgs.filter((im) => im.complete && im.naturalWidth === 0).map((im) => (im.currentSrc || im.src || '').replace(location.origin, '').slice(0, 90));
      // text running off the screen (phones): not inside a box that scrolls or clips on purpose
      const vw = document.documentElement.clientWidth;
      const overflow = [];
      for (const e of document.querySelectorAll('body *')) {
        if (e.closest('header,nav,template,[hidden],[role=dialog],[aria-hidden="true"]')) continue;
        if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 2)) continue;
        const r = e.getBoundingClientRect();
        if (!r.width || !r.height || (r.right <= vw + 1 && r.left >= -1)) continue;
        let clipped = false;
        for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
          const ps = getComputedStyle(p);
          if (/(hidden|auto|scroll|clip)/.test(ps.overflowX)) { const pr = p.getBoundingClientRect(); if (pr.right <= vw + 1 && pr.left >= -1) { clipped = ps.overflowX !== 'hidden' && ps.overflowX !== 'clip' ? true : r.left >= pr.right || r.right <= pr.left; if (!clipped && (ps.overflowX === 'hidden' || ps.overflowX === 'clip')) clipped = 'cut'; break; } }
        }
        if (clipped === true) continue;
        overflow.push((clipped === 'cut' ? 'cut off: ' : 'off screen: ') + norm(e.textContent).slice(0, 60));
      }
      return { heads, hidden, texts: [...new Set(texts)], broken, imgCount: imgs.length, overflow: [...new Set(overflow)], wide: document.documentElement.scrollWidth > vw + 1, h: document.documentElement.scrollHeight };
    });
    // tick boxes outside forms: ticking the first one of every list must change how it looks
    const ticks = await page.evaluate(async () => {
      const bad = [];
      const lists = new Set();
      document.querySelectorAll('label > input[type="checkbox"]').forEach((i) => { if (!i.closest('form,template,[hidden]') && i.nextElementSibling) lists.add(i.closest('ul') || i.closest('label').parentElement); });
      for (const ul of lists) {
        const inp = ul.querySelector('label > input[type="checkbox"]');
        const box = inp.nextElementSibling;
        const lab = inp.closest('label');
        lab.scrollIntoView({ block: 'center' });
        await new Promise((r) => setTimeout(r, 150));
        const before = getComputedStyle(box).backgroundColor + getComputedStyle(box).borderColor + box.className;
        lab.click();
        await new Promise((r) => setTimeout(r, 400));
        const after = getComputedStyle(box).backgroundColor + getComputedStyle(box).borderColor + box.className;
        if (!inp.checked || before === after) bad.push('tick box does not react: ' + lab.textContent.replace(/\s+/g, ' ').trim().slice(0, 50));
        lab.click();
      }
      return bad;
    }).catch(() => []);
    return { status: res ? res.status() : 0, ...data, ticks };
  } catch (e) {
    return { error: String(e.message || e).slice(0, 120) };
  } finally {
    await ctx.close();
  }
}

// every button inside the page (not header, footer, forms or pop-ups) pressed once: does the page react?
// returns { "<button text>": true | false }  (buttons whose part of the page keeps changing by itself are left out)
async function presses(url) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 850 } });
  const page = await ctx.newPage();
  const out = {};
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(1500);
    await page.evaluate(() => { const s = document.createElement('style'); s.textContent = '#cookie-banner,[aria-label*="cookie" i]{display:none!important}'; document.head.appendChild(s); });
    const list = await page.evaluate(() => {
      const t = (b) => (b.innerText || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      const seen = new Set();
      return [...document.querySelectorAll('main button, body > div button')].filter((b) => !b.closest('header,footer,form,[role="dialog"],nav,.bl-dock,#chatPanel,#chatBtn,template') && b.getClientRects().length && t(b) && !b.disabled && !/^(fixed)/.test(b.className))
        .map((b) => t(b)).filter((x) => !seen.has(x) && seen.add(x)).slice(0, 40);
    });
    for (const label of list) {
      const r = await page.evaluate(async (label) => {
        const W = (ms) => new Promise((r) => setTimeout(r, ms));
        const t = (b) => (b.innerText || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 60);
        const b = [...document.querySelectorAll('button')].find((x) => t(x) === label && x.getClientRects().length && !x.closest('header,footer,form,[role="dialog"]'));
        if (!b) return 'gone';
        b.scrollIntoView({ block: 'center' });
        await W(700);
        const area = b.closest('section') || b.parentElement.parentElement || document.body;
        const sig = () => { const a = b.isConnected ? area : (document.querySelectorAll('section')[0] || document.body); return document.body.innerText.length + '|' + a.innerText + '|' + [...document.querySelectorAll('[aria-expanded],[aria-selected],[aria-pressed],[aria-checked]')].map((x) => x.getAttribute('aria-expanded') + x.getAttribute('aria-selected') + x.getAttribute('aria-pressed') + x.getAttribute('aria-checked')).join('') + '|' + document.querySelectorAll('[role="dialog"]').length + '|' + Math.round(scrollY / 40); };
        const s0 = sig(); await W(600); const s1 = sig();
        if (s0 !== s1) return 'unstable';
        const cls = b.className;
        b.click();
        await W(900);
        const changed = sig() !== s1 || !b.isConnected || b.className !== cls;
        document.querySelectorAll('[role="dialog"]').forEach((d) => d.remove());
        return changed;
      }, label).catch(() => 'error');
      if (r === true || r === false) out[label] = r;
      if (r === 'error') { await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {}); await page.waitForTimeout(1200); }
    }
  } catch {}
  await ctx.close();
  return out;
}

const rows = [];
let i = 0;
async function worker() {
  while (i < paths.length) {
    const p = paths[i++];
    const lang = p.split('/')[1];
    const ours = await look(OURS + p);
    const problems = [];
    if (ours.error) problems.push('does not open: ' + ours.error);
    else {
      if (ours.status !== 200) problems.push('status ' + ours.status);
      for (const t of ours.hidden) problems.push('hidden: ' + t);
      for (const h of ours.heads.filter((x) => !x.v)) problems.push('heading hidden: ' + h.t);
      for (const b of ours.broken) problems.push('picture does not load: ' + b);
      for (const t of ours.ticks || []) problems.push(t);
      const phone = await look(OURS + p, 360);
      // what also runs off the screen on brightlink.ae itself (sliders, ticker lines) is how the website is made
      const livePhone = OWN.includes(lang) && LIVE ? await look(LIVE + p, 360) : null;
      const same = new Set(livePhone && !livePhone.error ? livePhone.overflow.map((o) => o.replace(/^[^:]*: /, '')) : []);
      if (!phone.error) {
        if (phone.wide && !(livePhone && livePhone.wide)) problems.push('phone: the page is wider than the screen (sideways scroll)');
        for (const o of phone.overflow.filter((o) => !same.has(o.replace(/^[^:]*: /, ''))).slice(0, 10)) problems.push('phone ' + o);
        for (const t of phone.hidden) problems.push('phone hidden: ' + t);
      }
      if (OWN.includes(lang) && LIVE) {
        const live = await look(LIVE + p);
        if (!live.error && live.status === 200) {
          const mine = new Set(ours.heads.filter((x) => x.v).map((x) => x.t));
          for (const h of live.heads.filter((x) => x.v && !mine.has(x.t))) problems.push('on brightlink.ae, missing here: ' + h.t);
          // text shown on brightlink.ae but not on our page (texts are compared without spaces and case)
          const key = (t) => t.toLowerCase().replace(/[^\p{L}\d]+/gu, '');
          const ourText = new Set(ours.texts.map(key));
          const missing = live.texts.filter((t) => !ourText.has(key(t)));
          if (missing.length) problems.push(`${missing.length} texts shown on brightlink.ae are not shown here: ` + missing.slice(0, 8).map((t) => '“' + t + '”').join(', '));
          if (live.imgCount > ours.imgCount) problems.push(`pictures: ${live.imgCount} on brightlink.ae, ${ours.imgCount} here`);
          // buttons that do something on brightlink.ae must do something here too
          const [pl, po] = await Promise.all([presses(LIVE + p), presses(OURS + p)]);
          const dead = Object.keys(pl).filter((k) => pl[k] === true && po[k] === false);
          if (dead.length) problems.push(`${dead.length} buttons react on brightlink.ae but not here: ` + dead.slice(0, 10).map((t) => '“' + t + '”').join(', '));
        }
      }
    }
    rows.push({ p, problems: [...new Set(problems)] });
    console.log((problems.length ? '✗ ' : '✓ ') + p + (problems.length ? '  (' + problems.length + ')' : ''));
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
await browser.close();

rows.sort((a, b) => a.p.localeCompare(b.p));
const bad = rows.filter((r) => r.problems.length);
let md = `# Every page checked one by one\n\n${rows.length} pages checked, ${rows.length - bad.length} complete, ${bad.length} with something missing or hidden.\n\n`;
for (const r of bad) md += `## ${r.p}\n${r.problems.slice(0, 15).map((x) => '- ' + x).join('\n')}${r.problems.length > 15 ? `\n- … and ${r.problems.length - 15} more` : ''}\n\n`;
md += `## All pages\n${rows.map((r) => `- ${r.problems.length ? '✗' : '✓'} ${r.p}`).join('\n')}\n`;
fs.writeFileSync(OUT, md);
console.log(`${rows.length} pages, ${bad.length} with problems`);

// Pages and posts added or changed in the admin, built from the website's own page designs:
// a new post looks exactly like a built-in guide, a new simple page like the website's legal pages.
// Nothing here runs for the website's own pages until the admin changes something.
import { SITE_URL, SITE_NAME, POSTS_BASE, POSTS_DIR } from './site';
import fs from 'fs';
import path from 'path';
import { SITE_ROOT, LANG_LIST } from './render';
import { decEnt, escAttr, escText } from './esc';
import { richHeadings, richToHtml, readingMinutes } from './rich';
import type { VsPage, VsPageMeta, VsPost, VsTr } from './store';
import type { Chrome } from './builder';

export const SITE_BASE = SITE_URL;
const BRAND_TAIL = ' | ' + SITE_NAME;

/** What the admin added or changed (all optional) */
export type SiteExtra = { pages: VsPage[]; posts: VsPost[]; meta: Record<string, VsPageMeta>; html: Record<string, string>; chrome?: Chrome };
export const emptyExtra = (x: Partial<SiteExtra>) => !(x.pages?.length || x.posts?.length || Object.keys(x.meta || {}).length || Object.keys(x.html || {}).length || x.chrome?.header || x.chrome?.footer || Object.keys(x.chrome?.byLang || {}).length || Object.keys(x.chrome?.menus || {}).length || x.chrome?.rules?.some((r) => r.on));

const tplCache: Record<string, { mtime: number; html: string }> = {};
function template(rel: string) {
  const fp = path.join(SITE_ROOT, rel);
  const st = fs.statSync(fp);
  const c = tplCache[rel];
  if (c && c.mtime === st.mtimeMs) return c.html;
  const html = fs.readFileSync(fp, 'utf8');
  tplCache[rel] = { mtime: st.mtimeMs, html };
  return html;
}
/** a built-in guide used as the design of new posts */
function guideTemplate() {
  const dir = path.join(SITE_ROOT, POSTS_DIR);
  const f = fs.readdirSync(dir).flatMap((x) => (x.endsWith('.html') && x !== 'index.html' ? [x] : fs.existsSync(path.join(dir, x, 'index.html')) ? [x + '/index.html'] : [])).sort()[0];
  return template(POSTS_DIR + '/' + f);
}

const absImg = (src: string) => (!src ? '' : /^https?:\/\//.test(src) ? src : SITE_BASE + (src.startsWith('/') ? src : '/' + src));
const rootImg = (src: string) => (!src || /^(https?:)?\/\//.test(src) || src.startsWith('/') ? src : '/' + src);

/** New browser title / description / share texts / address of a page */
export function setHead(html: string, o: { title?: string; description?: string; url?: string; image?: string }) {
  if (o.title !== undefined) {
    const t = escText(o.title);
    html = html.replace(/<title>[\s\S]*?<\/title>/, '<title>' + t + '</title>');
    html = html.replace(/(<meta property="og:title" content=")[^"]*(")/, (m, a, b) => a + escAttr(o.title!) + b);
    html = html.replace(/(<meta name="twitter:title" content=")[^"]*(")/, (m, a, b) => a + escAttr(o.title!) + b);
  }
  if (o.description !== undefined) {
    for (const re of [/(<meta name="description" content=")[^"]*(")/, /(<meta property="og:description" content=")[^"]*(")/, /(<meta name="twitter:description" content=")[^"]*(")/])
      html = html.replace(re, (m, a, b) => a + escAttr(o.description!) + b);
  }
  if (o.url) {
    html = html.replace(/(<link rel="canonical" href=")[^"]*(")/, (m, a, b) => a + escAttr(o.url!) + b);
    html = html.replace(/(<meta property="og:url" content=")[^"]*(")/, (m, a, b) => a + escAttr(o.url!) + b);
  }
  if (o.image) {
    html = html.replace(/(<meta property="og:image" content=")[^"]*(")/, (m, a, b) => a + escAttr(absImg(o.image!)) + b);
    html = html.replace(/(<meta name="twitter:image" content=")[^"]*(")/, (m, a, b) => a + escAttr(absImg(o.image!)) + b);
  }
  // structured data of the page it was copied from does not belong to the new one
  return html;
}

/** The fields of a post or page in one language (English when no translation exists) */
export function fieldsIn<T extends { tr?: Record<string, VsTr> }>(x: T, lang: string | null): T {
  const t = lang ? x.tr?.[lang] : undefined;
  if (!t) return x;
  const out: any = { ...x };
  for (const k of ['title', 'subtitle', 'crumb', 'cat', 'excerpt', 'description', 'body', 'html'] as const) if (t[k]) out[k] = t[k];
  return out;
}

const plainText = (h: string) => decEnt(String(h || '').replace(/<[^>]+>/g, ' '));
/** A finished HTML article: its sections get the guide's "sec-N" anchors for the "In this guide" box */
export function htmlArticle(html: string) {
  const headings: string[] = [];
  let n = 0;
  const out = html.replace(/<h2(\s[^>]*)?>([\s\S]*?)<\/h2>(\s*<details)?/g, (m, attrs: string | undefined, inner: string, faq: string | undefined) => {
    if (faq || /id="/.test(attrs || '')) return m;
    headings.push(plainText(inner).trim());
    return '<h2 id="sec-' + n++ + '"' + (attrs || '') + '>' + inner + '</h2>';
  });
  // questions and answers: the question as a bold heading with its answer always shown, no dropdown
  const flat = out.replace(/<details\b[^>]*>\s*<summary\b[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g, (m, q: string, a: string) =>
    '<div class="bl-faq-item" style="margin:0 0 18px"><h3 class="bl-faq-q" style="font-weight:700;font-size:1.08rem;line-height:1.4;margin:0 0 6px">' + q.trim() + '</h3><div class="bl-faq-a">' + a.trim() + '</div></div>');
  return { html: flat, headings };
}

/* ---------------------------------------------------------------- posts */
export function buildPost(post0: VsPost, lang: string | null) {
  const post = fieldsIn(post0, lang);
  let html = guideTemplate();
  html = setHead(html, { title: post.title + BRAND_TAIL, description: post.excerpt || post.title, url: SITE_BASE + POSTS_BASE + '/' + post0.slug, image: post0.image || undefined });
  // remove structured data that described the template guide
  html = html.replace(/<head>([\s\S]*?)<\/head>/, (m, h) => '<head>' + h.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '') + '</head>');
  // the current design (an exported article page with #article-body): its own builder
  if (html.includes('id="article-body"')) return buildPostCurrent(html, post0, post);
  const a = html.indexOf('<section class="artsec">');
  const b = html.indexOf('<div class="authorcard">', a);
  if (a < 0 || b < 0) return html;
  let head = html.slice(a, b);
  head = head.replace(/(<div class="crumb"[^>]*><a href="\/blog">[^<]*<\/a>)[^<]*(<\/div>)/, (m, x, y) => x + ' &nbsp;/&nbsp; ' + escText(post.cat || 'News') + y);
  head = head.replace(/(<h1[^>]*>)[\s\S]*?(<\/h1>)/, (m, x, y) => x + escText(post.title) + y);
  head = head.replace(/(<p class="meta"[^>]*>)[\s\S]*?(<\/p>)/, (m, x, y) => x + readingMinutes(post.html ? plainText(post.html) : post.body) + ' min read &nbsp;|&nbsp; By the Brightlink team &nbsp;|&nbsp; ' + escText(post0.date || '') + y);
  if (post0.image) head = head.replace(/<img class="heroimg"[^>]*>/, '<img class="heroimg" src="' + escAttr(rootImg(post0.image)) + '" alt="' + escAttr(post.title) + '">');
  else head = head.replace(/<img class="heroimg"[^>]*>\s*/, '');
  head = head.replace(/(<p class="lead"[^>]*>)[\s\S]*?(<\/p>)/, (m, x, y) => (post.excerpt ? x + escText(post.excerpt) + y : ''));
  head = head.replace(/<div class="summary"[\s\S]*?<\/ul><\/div>\s*/, '');
  const art = post.html ? htmlArticle(post.html) : { html: richToHtml(post.body), headings: richHeadings(post.body) };
  const hs = art.headings;
  head = head.replace(/<div class="tocbox">[\s\S]*?<\/ol><\/div>\s*/, hs.length > 1 ? '<div class="tocbox"><b>In this guide</b><ol>' + hs.map((h, i) => '<li><a href="#sec-' + i + '">' + escText(h) + '</a></li>').join('') + '</ol></div>\n' : '');
  // the article text: from the first section heading of the template to the author card
  const z = head.indexOf('<h2 id="sec-');
  if (z >= 0) head = head.slice(0, z);
  return html.slice(0, a) + head + art.html + '\n' + html.slice(b);
}

/** Cards of the added posts on /blog (newest first), in the same design as the guide cards */
export function postCards(posts: VsPost[], lang: string | null) {
  return posts
    .map((p0) => {
      const p = fieldsIn(p0, lang);
      const q = (p.title + ' ' + (p.excerpt || '') + ' ' + (p.cat || '')).toLowerCase();
      return (
        '<article class="post rv" data-cat="' + escAttr(p0.cat || 'News') + '" data-q="' + escAttr(q) + '">' +
        (p0.image ? '<img src="' + escAttr(rootImg(p0.image)) + '" alt="' + escAttr(p.title) + '" loading="lazy">' : '') +
        '<div class="body">\n<span class="pill">' + escText(p.cat || 'News') + '</span><h3><a href="' + POSTS_BASE + '/' + escAttr(p0.slug) + '" style="color:inherit">' + escText(p.title) + '</a></h3>\n' +
        '<p>' + escText(p.excerpt || '') + '</p><span class="meta">' + escText(p.cat || 'News') + ' &middot; ' + readingMinutes(p0.html ? plainText(p0.html) : p0.body) + ' min read &middot; ' + escText(p0.date || '') + '</span></div></article>'
      );
    })
    .join('');
}
export function injectPostCards(html: string, posts: VsPost[], lang: string | null) {
  if (!posts.length) return html;
  if (!html.includes('id="blogGrid"') && html.includes('<div id="articles-grid"')) return injectArticlesGrid(html, posts, lang);
  html = html.replace(/(<div class="postgrid" id="blogGrid">)/, (m) => m + postCards(posts, lang));
  // a filter button for a new category
  const have = new Set([...html.matchAll(/data-bcat="([^"]*)"/g)].map((m) => decEnt(m[1])));
  const add = Array.from(new Set(posts.map((p) => p.cat || 'News'))).filter((c) => !have.has(c));
  if (add.length) {
    const last = [...html.matchAll(/<button class="tab" data-bcat="[^"]*">[\s\S]*?<\/button>/g)].pop();
    if (last && last.index !== undefined) {
      const at = last.index + last[0].length;
      html = html.slice(0, at) + add.map((c) => '<button class="tab" data-bcat="' + escAttr(c) + '">' + escText(c) + '</button>').join('') + html.slice(at);
    }
  }
  return html;
}

/**
 * Pages hidden in the admin: other pages still had cards linking to them (home, business setup, the articles list),
 * which opened a "not found" page. Each such card now shows the newest published article instead; with no article
 * left to show (or on the articles list, which already lists every article) the card is taken out.
 */
export function swapHiddenCards(html: string, hidden: string[], posts: VsPost[], lang: string | null, removeOnly = false) {
  const sorted = [...posts].sort((x, y) => String(y.date || '').localeCompare(String(x.date || '')));
  const shown = new Set([...html.matchAll(/href="(?:\/en)?(\/[^"]*)"/g)].map((m) => m[1]));
  const queue = sorted.filter((p0) => !shown.has(POSTS_BASE + '/' + p0.slug));
  let touched = false;
  for (const h of hidden) {
    const rx = new RegExp('<a\\b[^>]*href="(?:/en)?' + h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"', 'g');
    for (let guard = 0; guard < 12; guard++) {
      rx.lastIndex = 0;
      const m = rx.exec(html);
      if (!m) break;
      const a = m.index;
      const d0 = html.lastIndexOf('<div', a);
      // the card's own wrapper: the <div> right around the link
      if (d0 < 0 || html.slice(d0, a).replace(/<div\b[^>]*>/, '').trim()) {
        html = html.slice(0, a) + html.slice(a).replace(/href="[^"]*"/, 'href="' + POSTS_BASE + '"');
        touched = true;
        continue;
      }
      const d1 = closeAt(html, d0, 'div');
      if (d1 < 0) break;
      const card = html.slice(d0, d1);
      const p0 = removeOnly ? undefined : queue.shift();
      let out = '';
      if (p0) {
        const p = fieldsIn(p0, lang);
        const oldCat = decEnt(((card.match(/<span\b[^>]*>([^<]{2,40})<\/span><\/div><\/div>/) || [])[1] || '')).trim();
        out = card
          .replace(/(<a\b[^>]*href=")[^"]*"/, '$1' + POSTS_BASE + '/' + escAttr(p0.slug) + '"')
          .replace(/(<h[23]\b[^>]*>)[\s\S]*?(<\/h[23]>)/, (x, y, z) => y + escText(p.title) + z)
          .replace(/(<\/h[23]><p\b[^>]*>)[\s\S]*?(<\/p>)/, (x, y, z) => y + escText(p.excerpt || '') + z);
        out = p0.date
          ? out.replace(/<time datetime="[^"]*"([^>]*)>[^<]*<\/time>/, (x, y) => '<time datetime="' + escAttr(p0.date || '') + '"' + y + '>' + escText(new Date(p0.date + 'T12:00:00Z').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })) + '</time>')
          : out.replace(/<time\b[^>]*>[^<]*<\/time>/, '');
        const pic = p0.image ? rootImg(p0.image) : '';
        out = pic
          ? out.replace(/<img\b[^>]*>/, (t) => t.replace(/\ssrcset="[^"]*"/, '').replace(/\ssrc="[^"]*"/, ' src="' + escAttr(pic) + '"').replace(/\salt="[^"]*"/, ' alt="' + escAttr(p.title) + '"'))
          : out.replace(/<img [^>]*>/, '');
        if (oldCat) out = out.replace('>' + oldCat + '</span></div></div>', '>' + escText(p.cat || 'News') + '</span></div></div>');
      }
      html = html.slice(0, d0) + out + html.slice(d1);
      touched = true;
    }
  }
  if (touched && !removeOnly) {
    const n = sorted.length;
    html = html.replace(/(View all articles<!-- --> \(<!-- -->)\d+(<!-- -->\))/, '$1' + n + '$2');
  }
  return html;
}

/** End of the element that opens at `at` (counts nested tags of the same name) */
function closeAt(html: string, at: number, tag: string) {
  const rx = new RegExp('<(/?)' + tag + '\\b[^>]*>', 'g');
  rx.lastIndex = at;
  let depth = 0;
  for (let m = rx.exec(html); m; m = rx.exec(html)) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return m.index + m[0].length;
  }
  return -1;
}

const IC_DATE = '<svg style="display:inline-block;vertical-align:-2px;margin-right:6px;flex:none" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01"/></svg>';

const catKey = (c?: string) => String(c || 'news').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'news';
const ownCat = (tpl: string) => decEnt(((tpl.match(/<span class="rounded-full bg-primary\/10[^"]*">([\s\S]*?)<\/span>/) || [])[1] || 'Visas').replace(/<[^>]+>/g, '')).trim();

/** The /articles page's numbers, category buttons (they filter the cards on the page) and a small shadow on the cards */
function articlesCounts(html: string, posts: VsPost[], tpl: string, lang: string | null) {
  type It = { key: string; label: string; date: string; gv: boolean };
  const ownLabel = ownCat(tpl);
  const ownDate = (tpl.match(/<time datetime="([^"]+)"/) || [])[1] || '';
  const ownTitle = (tpl.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/) || [])[1] || '';
  const items: It[] = posts.map((p0) => ({ key: catKey(p0.cat), label: fieldsIn(p0, lang).cat || p0.cat || 'News', date: p0.date || '', gv: /golden\s*visa/i.test(p0.cat + ' ' + p0.title) }));
  items.push({ key: catKey(ownLabel), label: ownLabel, date: ownDate, gv: /golden\s*visa/i.test(ownLabel + ' ' + ownTitle) });
  const cats: { key: string; label: string; n: number }[] = [];
  for (const it of items) {
    const c = cats.find((x) => x.key === it.key);
    if (c) c.n++;
    else cats.push({ key: it.key, label: it.label, n: 1 });
  }
  cats.sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
  // the four numbers at the top: guides, Golden Visa articles, topics, latest update
  const s0 = html.indexOf('lg:grid-cols-4">');
  if (s0 > 0) {
    const s1 = html.indexOf('</section>', s0);
    let box = html.slice(s0, s1);
    const vals = [items.length, items.filter((x) => x.gv).length, cats.length];
    let i = 0;
    box = box.replace(/(<span class="tabular-nums">)\d+(<\/span>)/g, (m, x, y) => (i < 3 ? x + vals[i++] + y : m));
    const latest = items.map((x) => x.date).filter(Boolean).sort().pop();
    if (latest) {
      let label = '';
      try {
        label = new Date(latest.slice(0, 10) + 'T12:00:00Z').toLocaleDateString(lang || 'en', { month: 'short', year: 'numeric' });
      } catch {
        /* keep */
      }
      if (label) box = box.replace(/(text-white">)([^<]*\d{4})(<\/div><div class="mt-2)/, (m, x, y, z) => x + escText(label) + z);
    }
    html = html.slice(0, s0) + box + html.slice(s1);
  }
  // category buttons: All plus one per category, with counts; a click filters the cards on this page
  const k0 = html.indexOf('<div class="-mx-1 mt-4 flex gap-2');
  const k1 = k0 >= 0 ? closeAt(html, k0, 'div') : -1;
  if (k0 >= 0 && k1 > 0) {
    const inner = html.slice(k0, k1);
    const anchors = inner.match(/<a\b[^>]*>[\s\S]*?<\/a>/g) || [];
    const act = anchors.find((a) => a.includes('aria-current')) || anchors[0];
    const ina = anchors.find((a) => !a.includes('aria-current')) || act;
    if (act && ina) {
      const base = ((act.match(/href="([^"?]*)/) || [])[1] || '/articles').replace(/&amp;/g, '&');
      const chip = (a: string, key: string, label: string, n: number) =>
        a
          .replace(/ aria-current="true"/, '')
          .replace(/href="[^"]*"/, 'href="' + escAttr(key === 'all' ? base : base + '?category=' + key) + '" data-blfilter="' + escAttr(key) + '"')
          .replace(/>[^<]*<span([^>]*)>[^<]*<\/span>/, (m, sa) => '>' + escText(label) + '<span' + sa + '>' + n + '</span>');
      const allLabel = decEnt(((act.match(/>([^<]*)<span/) || [])[1] || 'All')).trim();
      const actCls = (act.match(/class="([^"]*)"/) || [])[1] || '';
      const inaCls = (ina.match(/class="([^"]*)"/) || [])[1] || '';
      const actN = (act.match(/<span class="([^"]*)"/) || [])[1] || '';
      const inaN = (ina.match(/<span class="([^"]*)"/) || [])[1] || '';
      const chips = [chip(act, 'all', allLabel, items.length).replace('<a ', '<a aria-current="true" ')].concat(cats.map((c) => chip(ina, c.key, c.label, c.n)));
      const open = inner.slice(0, inner.indexOf('<a'));
      html = html.slice(0, k0) + open + chips.join('') + '</div>' + html.slice(k1);
      const cfg = JSON.stringify({ a: actCls, i: inaCls, an: actN, in: inaN });
      const js =
        '<script>(function(){var C=' + cfg.replace(/</g, '\\u003c') + ';function go(k){var n=0;document.querySelectorAll("a[data-blfilter]").forEach(function(a){var on=a.getAttribute("data-blfilter")===k;a.className=on?C.a:C.i;if(on)a.setAttribute("aria-current","true");else a.removeAttribute("aria-current");var s=a.querySelector("span");if(s)s.className=on?C.an:C["in"];});' +
        'document.querySelectorAll("#articles-grid [data-blcat]").forEach(function(c){var show=k==="all"||c.getAttribute("data-blcat")===k;c.style.display=show?"":"none";if(show){n++;c.classList.remove("opacity-0","translate-y-8");}});var st=document.querySelector("p strong.text-ink");if(st)st.textContent=n;}' +
        'document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[data-blfilter]");if(!a)return;e.preventDefault();go(a.getAttribute("data-blfilter"));try{history.replaceState(null,"",a.getAttribute("href"));}catch(x){}});' +
        'var m=location.search.match(/[?&]category=([^&]+)/);if(m){var k=decodeURIComponent(m[1]);if(document.querySelector("a[data-blfilter=\\""+k+"\\"]"))go(k);}})();</script>';
      html = html.replace(/<\/body>/, js + '</body>');
    }
  }
  // a small shadow around each article card and its picture
  html = html.replace('</head>', '<style id="bl-cards">#articles-grid>div:first-child>a.group{display:block}#articles-grid a.group{box-shadow:0 6px 22px rgba(17,17,17,.10)}#articles-grid a.group:hover{box-shadow:0 14px 34px rgba(228,30,36,.14)}#articles-grid a.group img{box-shadow:0 4px 14px rgba(17,17,17,.12)}#articles-grid>div:first-child>a.group{box-shadow:0 10px 30px rgba(17,17,17,.12),0 0 0 1.5px rgba(228,30,36,.22)}#articles-grid>div:first-child>a.group:hover{box-shadow:0 16px 40px rgba(228,30,36,.16),0 0 0 1.5px rgba(228,30,36,.35)}#articles-grid>div:first-child>a.group img{box-shadow:none}@media (max-width:1023px){#articles-grid>div:first-child [class*="aspect-[16/10]"]{aspect-ratio:auto!important;min-height:0!important;line-height:0}#articles-grid>div:first-child [class*="aspect-[16/10]"] img{height:auto!important;object-fit:contain!important;display:block}}</style></head>');
  return html;
}

/**
 * The /articles page of the current design (one "Featured" card in #articles-grid): the newest article takes the
 * featured card, every other article (the added ones and the page's own guide) follows in a grid of cards made
 * from the same card, so new Auto Publisher posts show on the website as soon as they are published.
 */
function injectArticlesGrid(html: string, posts: VsPost[], lang: string | null) {
  const g = html.indexOf('<div id="articles-grid"');
  const c0 = html.indexOf('<div style="transition-delay:', g);
  if (g < 0 || c0 < 0) return html;
  const c1 = closeAt(html, c0, 'div');
  if (c1 < 0) return html;
  const tpl = html.slice(c0, c1);
  const fmt = (d?: string) => {
    try {
      return d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '';
    } catch {
      return '';
    }
  };
  const fill = (card: string, p0: VsPost) => {
    const p = fieldsIn(p0, lang);
    const href = POSTS_BASE + '/' + escAttr(p0.slug);
    let out = card
      .replace('<div style="transition-delay:', '<div data-blcat="' + escAttr(catKey(p0.cat)) + '" style="transition-delay:')
      .replace(/<a href="[^"]*"/, '<a href="' + href + '"')
      .replace(/(<h2\b[^>]*>)[\s\S]*?(<\/h2>)/, (m, x, y) => x + escText(p.title) + y)
      .replace(/(<\/h2><p\b[^>]*>)[\s\S]*?(<\/p>)/, (m, x, y) => x + escText(p.excerpt || '') + y)
      .replace(/(<span class="rounded-full bg-primary\/10[^"]*">)[\s\S]*?(<\/span>)/, (m, x, y) => x + escText(p.cat || 'News') + y)
      .replace(/<time datetime="[^"]*"([^>]*)>[\s\S]*?<\/time>/, (m, x) => (p0.date ? '<time datetime="' + escAttr(p0.date) + '"' + x + '>' + IC_DATE + escText(fmt(p0.date)) + '</time>' : ''));
    out = p0.image
      ? out.replace(/<img src="[^"]*" alt="[^"]*"/, '<img src="' + escAttr(rootImg(p0.image)) + '" alt="' + escAttr(p.title) + '"')
      : out.replace(/<img [^>]*>/, '');
    return out;
  };
  // the smaller grid card: picture on top, text below, no "Featured" badge
  const small = (card: string) =>
    card
      .replace(/<span class="inline-flex items-center gap-1\.5 rounded-full bg-primary [^"]*">[\s\S]*?<\/span>/, '')
      .replace('class="grid lg:grid-cols-12"', 'class="grid" style="display:flex;flex-direction:column;height:100%"')
      .replace(/class="relative aspect-\[16\/10\][^"]*"/, 'class="relative overflow-hidden" style="line-height:0"')
      .replace(/class="h-full w-full object-cover/, 'style="display:block;height:auto" class="w-full')
      .replace(/class="flex flex-col justify-center p-6 sm:p-8 lg:col-span-5"/, 'class="flex flex-col justify-center p-6" style="flex:1"')
      .replace(/class="mt-4 font-display text-\[clamp\([^"]*\)\]/, 'style="font-size:1.25rem;line-height:1.3" class="mt-4 font-display')
      .replace(/<a href="([^"]*)" class="group relative/, '<a href="$1" style="display:flex;height:100%" class="group relative');
  const sorted = [...posts].sort((x, y) => String(y.date || '').localeCompare(String(x.date || '')));
  const own = tpl.replace('<div style="transition-delay:', '<div data-blcat="' + escAttr(catKey(ownCat(tpl))) + '" style="transition-delay:'); // the page's own guide stays, as the last card
  const featured = fill(tpl, sorted[0]);
  const rest = sorted.slice(1).map((p, i) => small(fill(tpl, p)).replace('transition-delay:0ms', 'transition-delay:' + Math.min(i, 5) * 80 + 'ms'));
  rest.push(small(own).replace(/(<time [^>]*>)(?!<svg)/, '$1' + IC_DATE));
  const grid = '<div class="bl-post-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:24px;margin-top:28px">' + rest.join('') + '</div>';
  html = html.slice(0, c0) + featured + grid + html.slice(c1);
  const n = posts.length + 1;
  html = articlesCounts(html, sorted, tpl, lang);
  html = html.replace(/(<p>Showing<!-- --> <strong class="text-ink">)\d+(<\/strong> <!-- -->)articles?/, (m, x, y) => x + n + y + (n === 1 ? 'article' : 'articles'));
  return html;
}


/**
 * An added post on the current article design (the exported guide page): title, category, date, reading time,
 * cover, text, "In this guide" and the share links all become the post's own, so every article shows its own
 * content instead of the template guide.
 */
function buildPostCurrent(html: string, post0: VsPost, post: VsPost) {
  const tplTitle = decEnt(((html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || '').replace(/<[^>]+>/g, '')).trim();
  // the template guide's own address, from its share links (the head already has the post's)
  const tplSlug = (html.match(/%2Farticles%2F([a-z0-9-]+)/) || [])[1] || 'types-of-business-visas-in-dubai';
  const cat = post.cat || 'News';
  const catSlug = cat.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const fmt = (d?: string) => {
    try {
      return d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '';
    } catch {
      return '';
    }
  };
  const art = post.html ? htmlArticle(post.html) : { html: richToHtml(post.body), headings: richHeadings(post.body) };
  const body0 = html.indexOf('<div id="article-body"');
  // hero: category, title, date, reading time
  let top = html.slice(0, body0);
  top = top.replace(/(<h1\b[^>]*>)[\s\S]*?(<\/h1>)/, (m, x, y) => x + escText(post.title) + y);
  const lastCat = [...top.matchAll(/<a\b[^>]*href="\/en\/articles\?category=[^"]*"[^>]*>[^<]*<\/a>/g)].pop();
  if (lastCat && lastCat.index !== undefined)
    top = top.slice(0, lastCat.index) + lastCat[0].replace(/category=[^"]*"/, 'category=' + escAttr(catSlug) + '"').replace(/>[^<]*<\/a>$/, '>' + escText(cat) + '</a>') + top.slice(lastCat.index + lastCat[0].length);
  top = top.replace(/<time datetime="[^"]*">[^<]*<\/time>/, post0.date ? '<time datetime="' + escAttr(post0.date) + '">' + escText(fmt(post0.date)) + '</time>' : '');
  top = top.replace(/\d+<!-- --> <!-- -->min read/, readingMinutes(post.html ? plainText(post.html) : post.body) + '<!-- --> <!-- -->min read');
  // cover picture (the one just before the text)
  const imgs = [...top.matchAll(/<img src="[^"]*" alt="[^"]*" class="h-auto w-full rounded-3xl[^>]*>/g)];
  const cov = imgs.pop();
  if (cov && cov.index !== undefined)
    top = top.slice(0, cov.index) + (post0.image ? cov[0].replace(/<img src="[^"]*" alt="[^"]*"/, '<img src="' + escAttr(rootImg(post0.image)) + '" alt="' + escAttr(post.title) + '"') : '') + top.slice(cov.index + cov[0].length);
  // the text
  const open = html.indexOf('>', body0) + 1;
  const end = closeAt(html, body0, 'div');
  if (end < 0) return html;
  let rest = html.slice(end);
  // "In this guide": the post's own headings
  rest = rest.replace(/(<nav aria-label="Table of contents"[\s\S]*?<ol\b[^>]*>)([\s\S]*?)(<\/ol>)/, (m, x, items: string, y) => {
    const a = (items.match(/<a href="#[^"]*" class="([^"]*)"/) || [])[1] || '';
    return art.headings.length ? x + art.headings.map((h, i) => '<li><a href="#sec-' + i + '" class="' + a + '">' + escText(h) + '</a></li>').join('') + y : x + y;
  });
  if (!art.headings.length) rest = rest.replace(/<nav aria-label="Table of contents"[\s\S]*?<\/nav>/, '');
  // topics and share links of this post, up to the side column
  const side = rest.indexOf('<aside');
  let share = side > 0 ? rest.slice(0, side) : rest;
  share = share
    .split(encodeURIComponent(tplTitle)).join(encodeURIComponent(post.title))
    .split(tplSlug).join(escAttr(post0.slug))
    .replace(/(href="\/en\/articles\?category=)[^"]*("[^>]*>)[^<]*(<\/a>)/g, (m, x, y, z) => x + escAttr(catSlug) + y + escText(cat) + z);
  rest = share + (side > 0 ? rest.slice(side) : '');
  return top + html.slice(body0, open) + art.html + '</div>' + rest;
}

/* ---------------------------------------------------------------- simple pages */
export function buildSimplePage(page0: VsPage, lang: string | null) {
  const pg = fieldsIn(page0, lang);
  let html = template('privacy.html');
  html = setHead(html, { title: pg.title + BRAND_TAIL, description: pg.description || pg.subtitle || pg.title, url: SITE_BASE + '/' + page0.slug, image: page0.image || undefined });
  html = html.replace(/<head>([\s\S]*?)<\/head>/, (m, h) => '<head>' + h.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '') + '</head>');
  const a = html.indexOf('<div class="pagehero">');
  const b = html.indexOf('<section style="padding-top:0"><div class="wrap"><div class="ctaband', a);
  if (a < 0 || b < 0) return html;
  const bg = rootImg(page0.image) || '/assets/img/desert.jpg';
  const hero =
    '<div class="pagehero"><div class="phbg" style="background-image:url(\'' + escAttr(bg).replace(/'/g, '%27') + '\')"></div><div class="phshade"></div><div class="wrap">' +
    (pg.crumb ? '<div class="crumb">' + escText(pg.crumb) + '</div>' : '') +
    '<h1>' + escText(pg.title) + '</h1>' + (pg.subtitle ? '<p>' + escText(pg.subtitle) + '</p>' : '') + '</div></div>\n';
  const body = '<section><div class="wrap"><article class="article">\n' + richToHtml(pg.body) + '\n</article></div></section>\n';
  return html.slice(0, a) + hero + body + html.slice(b);
}

/** A full-HTML page made in the admin: its own head; the address and the canonical link follow the new address */
export function buildHtmlPage(page: VsPage) {
  let html = page.html || '';
  html = html.replace(/(<link rel="canonical" href=")[^"]*(")/, (m, a, b) => a + SITE_BASE + '/' + page.slug + b);
  html = html.replace(/(<meta property="og:url" content=")[^"]*(")/, (m, a, b) => a + SITE_BASE + '/' + page.slug + b);
  return html;
}

/* ---------------------------------------------------------------- sitemap */
export function sitemapXml(xml: string, ex: SiteExtra, hiddenGuides: string[] = []) {
  const hidden = new Set(Object.entries(ex.meta).filter(([, v]) => v.hidden).map(([k]) => k));
  for (const g of hiddenGuides) hidden.add(POSTS_BASE + '/' + g);
  if (hidden.size) xml = xml.replace(/<url><loc>https?:\/\/[^/<]+([^<]*)<\/loc><\/url>\n?/g, (m, p) => (hidden.has(p || '/') ? '' : m));
  const add = [
    ...ex.pages.filter((p) => p.published).map((p) => '/' + p.slug),
    ...ex.posts.filter((p) => p.published).map((p) => POSTS_BASE + '/' + p.slug),
  ];
  if (add.length) xml = xml.replace('</urlset>', add.map((p) => '<url><loc>' + SITE_BASE + p + '</loc></url>').join('\n') + '\n</urlset>');
  return xml;
}

/* ---------------------------------------------------------------- texts of a page (for the translator) */
const TOKEN_RE = /(<!--[\s\S]*?-->|<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>)/g;
export function pageTexts(html: string) {
  const out = new Set<string>();
  for (const tok of html.split(TOKEN_RE)) {
    if (!tok) continue;
    if (tok[0] === '<') {
      if (/^<(script|style|!--)/i.test(tok)) continue;
      for (const m of tok.matchAll(/\b(alt|title|placeholder|content)="([^"]*)"/g)) {
        const v = m[2];
        if (/\p{L}/u.test(v) && !/^(https?:|\/|width=|#)/.test(v)) out.add(v);
      }
    } else {
      const c = tok.trim();
      if (c && /\p{L}/u.test(decEnt(c))) out.add(c);
    }
  }
  return Array.from(out);
}

export const ALL_LANGS = LANG_LIST;

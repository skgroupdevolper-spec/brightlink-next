// Brightlink public pages: the finished HTML in site/public is served at the same addresses as brightlink.ae.
// English and the website's own languages are finished files (site/public/<lang>/…); the added languages are
// made from the English page with the translations (Admin → Translations).
// Changes from the admin (texts, page titles, styling, header/menu/footer, pages and posts) are applied on top, only when set.
import { applyVisual, type PageVisual } from './visual-core';
import fs from 'fs';
import path from 'path';
import { htmlToRich, richToHtml } from './rich';
import { applyChrome, applyMenus, applyRules } from './builder';
import { WHATSAPP_NUMBER, SITE_URL, SITE_LANGS, OWN_LANGS, RTL_LANGS, DEFAULT_LANG, POSTS_BASE, POSTS_DIR, POSTS_INDEX } from './site';
import { notFoundPage } from './notfound';
import { buildHtmlPage, buildPost, buildSimplePage, emptyExtra, injectPostCards, setHead, sitemapXml, swapHiddenCards, type SiteExtra } from './pages';

export const SITE_ROOT = path.join(process.cwd(), 'site', 'public');
export const I18N_DIR = path.join(process.cwd(), 'site', 'i18n');
export const LANG_LIST = [...SITE_LANGS];
/** a language prefix, English included (/en/…) */
export const LANG_RE = new RegExp('^\\/(' + [DEFAULT_LANG, ...LANG_LIST].join('|') + ')(\\/(.*))?$');
const RTL: Record<string, 1> = Object.fromEntries(RTL_LANGS.map((l) => [l, 1 as const]));
/** the folder of the English pages */
export const EN_ROOT = path.join(SITE_ROOT, DEFAULT_LANG);
export const NOT_FOUND_HTML = notFoundPage('en');
const notFound = (lang: string | null) => {
  const l = lang || 'en';
  let body = notFoundPage(l);
  // languages without their own pages: the English 404 in the visitor's language
  if (l !== 'en' && !OWN_LANGS.includes(l)) {
    try { body = translateHtml(body, l, '/404', {}); } catch { /* English */ }
  }
  return { kind: 'html' as const, status: 404, body };
};

export type Edits = Record<string, Record<string, string>>; // lang -> source text -> replacement
export type GuideOverride = {
  title?: string;
  cat?: string;
  excerpt?: string;
  image?: string;
  body?: string;
  published?: boolean;
  /** deleted in the admin: off the website and the sitemap, listed under Deleted (can be restored) */
  deleted?: boolean;
  updatedAt?: string;
  /** translations of the changed guide (language -> fields) */
  tr?: Record<string, { title?: string; cat?: string; excerpt?: string; body?: string; manual?: boolean; at?: string }>;
};
export type Styling = { css: string; pages: Record<string, string> }; // css for every page, extra css per clean path

const mapCache: Record<string, { mtime: number; map: Record<string, string> }> = {};
export function loadLangMap(lang: string): Record<string, string> {
  const fp = path.join(I18N_DIR, lang + '.json');
  try {
    const st = fs.statSync(fp);
    const c = mapCache[lang];
    if (c && c.mtime === st.mtimeMs) return c.map;
    const map = JSON.parse(fs.readFileSync(fp, 'utf8'));
    mapCache[lang] = { mtime: st.mtimeMs, map };
    return map;
  } catch {
    return {};
  }
}

export { escAttr, escText, decEnt } from './esc';
import { escAttr, escText, decEnt } from './esc';

const TOKEN_RE = /(<!--[\s\S]*?-->|<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>)/g;

export function translateHtml(html: string, lang: string, cleanPath: string, edits: Record<string, string>) {
  const map: Record<string, string> = Object.assign({}, loadLangMap(lang) || {}, edits || {});
  const tokens = html.split(TOKEN_RE);
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (!tok) continue;
    if (tok[0] === '<') {
      if (/^<(script|style)/i.test(tok)) continue;
      if (/^<html/i.test(tok)) {
        tokens[i] = tok.replace(/\slang="en"/, ' lang="' + lang + '"').replace(/\sdir="(ltr|rtl)"/, '').replace(/^<html/i, '<html dir="' + (RTL[lang] ? 'rtl' : 'ltr') + '"');
        continue;
      }
      // links to English pages stay in the visitor's language
      const t = /^<a\s/i.test(tok) ? tok.replace(/href="\/en(\/|")/, (m, e) => 'href="/' + lang + e) : tok;
      tokens[i] = t.replace(/\b(alt|title|placeholder|content)="([^"]*)"/g, (m, a, v) => {
        const tr = map[v] || map[decEnt(v)];
        return tr ? a + '="' + escAttr(tr) + '"' : m;
      });
    } else {
      const core = tok.trim();
      if (core) {
        const tr = map[core] || map[decEnt(core)];
        if (tr) tokens[i] = tok.replace(core, escText(tr));
      }
    }
  }
  let out = tokens.join('');
  const base = cleanPath === '/' ? '' : cleanPath;
  return withAlternates(out, base, lang);
}

/** hreflang links of a page in every language (Google shows each visitor the page in their language) */
export function withAlternates(html: string, base: string, lang?: string) {
  const u = (l: string) => SITE_URL + '/' + l + base;
  // each page names its own address as the main one (without it Google picks one of the 21 language copies itself)
  if (lang && !/<link[^>]+rel="canonical"/i.test(html)) html = html.replace('</head>', '<link rel="canonical" href="' + u(lang) + '"></head>');
  if (html.includes('hreflang="x-default"')) return html;
  const alts = ['<link rel="alternate" hreflang="x-default" href="' + u(DEFAULT_LANG) + '">', '<link rel="alternate" hreflang="' + DEFAULT_LANG + '" href="' + u(DEFAULT_LANG) + '">']
    .concat(LANG_LIST.map((l) => '<link rel="alternate" hreflang="' + l + '" href="' + u(l) + '">'))
    .join('');
  return html.replace('</head>', alts + '</head>');
}

export function applyEditsEn(html: string, ed: Record<string, string>) {
  if (!ed || !Object.keys(ed).length) return html;
  const tokens = html.split(TOKEN_RE);
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (!tok || tok[0] === '<') continue;
    const core = tok.trim();
    if (core && ed[core]) tokens[i] = tok.replace(core, escText(ed[core]));
  }
  return tokens.join('');
}

/* ---------- guides (WordPress-style edits of the built-in guides) ---------- */
export function guideZone(html: string) {
  const a = html.indexOf('<h2 id="sec-');
  if (a < 0) return null;
  const b = html.indexOf('<div class="authorcard">', a);
  if (b < 0) return null;
  return { a, b };
}
/** the guide's article text in the editor format (sections, lists, pictures, FAQ) */
export function zoneToText(zone: string) {
  return htmlToRich(zone);
}
/** editor text back to the guide's HTML */
export function textToZone(text: string) {
  return richToHtml(text);
}
/** the override fields in one language (the English change when that language has no translation yet) */
export function guideIn(ov: GuideOverride, lang: string | null): GuideOverride {
  const t = lang ? ov.tr?.[lang] : undefined;
  if (!t) return ov;
  return { ...ov, title: t.title || ov.title, cat: t.cat || ov.cat, excerpt: t.excerpt || ov.excerpt, body: t.body || ov.body };
}
export function applyGuideOverride(html: string, ov: GuideOverride) {
  if (ov.title) {
    html = html.replace(/<title>([\s\S]*?)<\/title>/, (mm, t1: string) => {
      const i = t1.indexOf(' |');
      return '<title>' + escText(ov.title!) + (i >= 0 ? t1.slice(i) : '') + '</title>';
    });
    html = html.replace(/(<h1[^>]*>)[\s\S]*?(<\/h1>)/, (mm, o, c) => o + escText(ov.title!) + c);
  }
  if (ov.excerpt) html = html.replace(/(<meta name="description" content=")[^"]*(")/, (mm, a, b) => a + escAttr(ov.excerpt!) + b);
  if (ov.body) {
    const z = guideZone(html);
    if (z) html = html.slice(0, z.a) + textToZone(ov.body) + '\n' + html.slice(z.b);
  }
  return html;
}
export function applyIndexOverrides(html: string, govs: Record<string, GuideOverride>) {
  return html.replace(/<article class="post[^"]*"[^>]*>[\s\S]*?<\/article>/g, (card) => {
    const m = card.match(/href="\/blog\/([a-z0-9-]+)"/);
    if (!m) return card;
    const ov = govs[m[1]];
    if (!ov) return card;
    if (ov.published === false) return '';
    let out = card;
    if (ov.title) out = out.replace(/(<h3><a[^>]*>)[\s\S]*?(<\/a><\/h3>)/, (mm, a, b) => a + escText(ov.title!) + b);
    if (ov.excerpt) out = out.replace(/(<\/h3>\s*<p>)[\s\S]*?(<\/p>)/, (mm, a, b) => a + escText(ov.excerpt!) + b);
    if (ov.image) out = out.replace(/(<img[^>]*src=")[^"]*(")/, (mm, a, b) => a + escAttr(ov.image!) + b);
    if (ov.cat) {
      out = out.replace(/data-cat="[^"]*"/, 'data-cat="' + escAttr(ov.cat) + '"');
      out = out.replace(/(<span class="pill">)[\s\S]*?(<\/span>)/, (mm, a, b) => a + escText(ov.cat!) + b);
    }
    if (ov.title || ov.excerpt || ov.cat) {
      const q = ((ov.title || '') + ' ' + (ov.excerpt || '') + ' ' + (ov.cat || '')).toLowerCase();
      out = out.replace(/data-q="[^"]*"/, 'data-q="' + escAttr(q) + '"');
    }
    return out;
  });
}
export function listBuiltGuides() {
  const gdir = path.join(SITE_ROOT, POSTS_DIR);
  let files: string[] = [];
  try {
    // <slug>.html, or a folder <slug>/index.html (brightlink.ae)
    files = fs.readdirSync(gdir).flatMap((f) => (f.endsWith('.html') && f !== 'index.html' ? [f] : fs.existsSync(path.join(gdir, f, 'index.html')) ? [f + '/index.html'] : []));
  } catch {
    /* none */
  }
  let indexHtml = '';
  try {
    indexHtml = fs.readFileSync(path.join(SITE_ROOT, POSTS_INDEX), 'utf8');
  } catch {
    /* none */
  }
  const cards: Record<string, { cat: string; image: string }> = {};
  indexHtml.replace(/<article class="post[^"]*"[^>]*>[\s\S]*?<\/article>/g, (card) => {
    const m = card.match(/href="\/blog\/([a-z0-9-]+)"/);
    if (m) {
      const cm = card.match(/data-cat="([^"]*)"/);
      const im = card.match(/<img[^>]*src="([^"]*)"/);
      cards[m[1]] = { cat: cm ? decEnt(cm[1]) : '', image: im ? im[1] : '' };
    }
    return card;
  });
  return files.map((f) => {
    const slug = f.endsWith('/index.html') ? f.slice(0, -11) : f.slice(0, -5);
    let title = slug;
    let excerpt = '';
    try {
      const h = fs.readFileSync(path.join(gdir, f), 'utf8');
      const hm = h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
      if (hm) title = decEnt(hm[1].replace(/<[^>]+>/g, '')).trim();
      const dm = h.match(/<meta name="description" content="([^"]*)"/);
      if (dm) excerpt = decEnt(dm[1]);
    } catch {
      /* unreadable */
    }
    return { slug, title, excerpt, cat: (cards[slug] || {}).cat || '', image: (cards[slug] || {}).image || '' };
  });
}

const RTL_CSS = [
  'html[dir="rtl"] .relative.font-display>ul.absolute.right-0.top-full{right:auto;left:0;max-height:70vh;overflow-y:auto;overscroll-behavior:contain}',
  'html[dir="rtl"] .relative.font-display>ul.absolute.right-0.top-full button{text-align:right}',
  'html[dir="rtl"] .relative.font-display>ul.absolute.right-0.top-full button>span:first-child{direction:auto}',
  'html[dir="rtl"] body{overflow-x:clip}',
].join('');

/** Adds the admin's page styling (if any) just before </head>; without styling the page is untouched */
export function applyStyling(html: string, cleanPath: string, s?: Styling | null) {
  if (!s) return html;
  const css = [s.css || '', (s.pages || {})[cleanPath] || ''].map((x) => x.trim()).filter(Boolean).join('\n');
  if (!css) return html;
  const safe = css.replace(/<\/style/gi, '<\\/style');
  return html.replace('</head>', '<style id="vs-styling">' + safe + '</style></head>');
}

export type PageResult =
  | { kind: 'html'; status: number; body: string; mime?: string }
  | { kind: 'redirect'; status: number; location: string }
  | { kind: 'file'; status: number; path: string; mime: string; cache: string };

export const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.txt': 'text/plain', '.ico': 'image/x-icon', '.json': 'application/json',
  '.pdf': 'application/pdf', '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff2': 'font/woff2', '.woff': 'font/woff',
};

export type RenderSources = {
  edits: (lang: string) => Promise<Record<string, string>>;
  guides: () => Promise<Record<string, GuideOverride>>;
  styling: () => Promise<Styling | null>;
  /** pages and posts added or changed in the admin */
  extra?: () => Promise<SiteExtra>;
  /** changes made in the visual editor (texts, pictures, colours, sizes) */
  visual?: () => Promise<Record<string, PageVisual>>;
};

/** The sitemap also lists every page in the 13 translated languages (each /en/... page as /<lang>/...) */
function withMoreLangs(xml: string): string {
  const more = SITE_LANGS.filter((l) => !OWN_LANGS.includes(l));
  if (!more.length) return xml;
  const extra: string[] = [];
  const out = xml.replace(/<url>[\s\S]*?<\/url>/g, (u) => {
    const loc = (u.match(/<loc>([^<]*)<\/loc>/) || [])[1] || '';
    const m = loc.match(/^(https?:\/\/[^/]+)\/en(\/.*)?$/);
    if (!m) return u;
    const links = more.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${m[1]}/${l}${m[2] || ''}" />`).join('\n');
    const nu = u.replace('</url>', links + '\n</url>');
    for (const l of more) extra.push(nu.replace(/<loc>[^<]*<\/loc>/, `<loc>${m[1]}/${l}${m[2] || ''}</loc>`));
    return nu;
  });
  return out.replace('</urlset>', extra.join('\n') + '\n</urlset>');
}

// version of /bl-site.css and /bl-site.js (raise it when they change, so browsers load the new files)
// raise on every change of public/bl-site.js or bl-site.css: browsers keep each version for a year
const BL_ASSETS = 61;

// The header's "Contact Us" button (phone icon) is "Apply now" and opens the online application
const APPLY_NOW: Record<string, string> = { en: 'Apply now', ar: 'قدّم الآن', ru: 'Подать заявку', de: 'Jetzt beantragen', es: 'Solicitar ahora', fr: 'Faire une demande', tr: 'Hemen başvur', zh: '立即申请' };
function withApplyButton(html: string, lang: string) {
  // every red "Contact Us" button with the phone icon (desktop header and phone menu) becomes two:
  // a round phone button (calls the office) and an "Apply now" button (online application)
  return html.replace(/<a ([^>]*bg-primary[^>]*)href="\/[a-z]{2}\/contact(?:s|-us)(?:#order)?"([^>]*)>([\s\S]*?)<\/a>/g, (m, a1, a2, inner) => {
    if (!inner.includes('M1.885.511')) return m;
    const label = APPLY_NOW[lang] || APPLY_NOW.en;
    const svg = (inner.match(/<svg[\s\S]*?<\/svg>/) || [''])[0].replace(/ class="[^"]*"/, '');
    const noIcon = inner.replace(/<svg[\s\S]*?<\/svg>/, '');
    const nin = /<span class="relative">[^<]*<\/span>$/.test(noIcon) ? noIcon.replace(/<span class="relative">[^<]*<\/span>$/, '<span class="relative">' + label + '</span>') : noIcon.replace(/[^<>]*$/, label);
    const ic = 'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-white text-primary transition-colors hover:bg-primary hover:text-white';
    const phone = `<a href="tel:+${WHATSAPP_NUMBER}" aria-label="Call us" title="Call us" class="bl-ic bl-ic-phone ${ic}">${svg}</a>`;
    // the client account (sign in / dashboard)
    const user = `<a href="/portal" aria-label="My account" title="My account" class="bl-ic bl-ic-user ${ic}"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"></circle><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"></path></svg></a>`;
    void phone; // no phone button (removed on request): account icon + Apply now
    return '<span class="bl-cta inline-flex items-center gap-2">' + user + '<a ' + a1.replace('class="', 'class="bl-apply ') + 'href="/portal/apply"' + a2 + '>' + nin + '</a></span>';
  });
}

/** Resolves a request path exactly like the old server.js (language prefix, .html → clean URL, <path>.html / <path>/index.html, branded 404) */
export async function renderPage(pathname: string, search: string, src: RenderSources): Promise<PageResult> {
  let p = pathname;
  let reqLang: string | null = null;
  const lm = p.match(LANG_RE);
  if (lm) {
    reqLang = lm[1];
    p = '/' + (lm[3] || '');
    if (p.length > 1 && p.endsWith('/')) return { kind: 'redirect', status: 308, location: pathname.replace(/\/+$/, '') + (search || '') };
  } else if (p !== '/sitemap.xml') {
    // a file of the website (/images/…, /Brightlinklogo.png, /bl/…), or a page address without its language: /en/…
    const file = path.extname(p) ? findFile(SITE_ROOT, p) : null;
    if (file) return { kind: 'file', status: 200, path: file, mime: MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', cache: 'public, max-age=86400' };
    if (!path.extname(p)) return { kind: 'redirect', status: 308, location: '/' + DEFAULT_LANG + (p === '/' ? '' : p.replace(/\/+$/, '')) + (search || '') };
    return notFound(null);
  }
  // English is the website's own language: inside, it is handled as "no language" (its texts are the originals)
  if (reqLang === DEFAULT_LANG) reqLang = null;
  // added languages have no files of their own: their page is the English page, translated
  const ownFiles = !reqLang || OWN_LANGS.includes(reqLang);
  // clean addresses like the old server: /index.html -> /, /ar/index.html -> /ar/, /blog/x.html -> /blog/x
  if (p.endsWith('.html')) {
    let clean = p.slice(0, -5);
    if (clean === '/index') clean = '';
    else if (clean.endsWith('/index')) clean = clean.slice(0, -6);
    return { kind: 'redirect', status: 301, location: '/' + (reqLang || DEFAULT_LANG) + clean + (search || '') };
  }
  const ex: SiteExtra = src.extra ? await src.extra() : { pages: [], posts: [], meta: {}, html: {} };
  const changed = !emptyExtra(ex);
  // old links of news posts (/blog-post?slug=...) open the post
  if (changed && ex.meta[p]?.hidden) return notFound(reqLang);
  const govs = await src.guides();
  if (p === '/sitemap.xml') {
    let xml = fs.readFileSync(path.join(SITE_ROOT, 'sitemap.xml'), 'utf8');
    if (changed || Object.values(govs).some((g) => g.published === false)) xml = sitemapXml(xml, ex, Object.keys(govs).filter((k) => govs[k].published === false));
    return { kind: 'html', status: 200, body: withMoreLangs(xml), mime: 'application/xml' };
  }
  // a page or post made in the admin
  let html: string | null = null;
  let is404 = false;
  let own = false; // texts already in the visitor's language
  if (changed) {
    const cp = ex.pages.find((x) => '/' + x.slug === p && x.published);
    const gm = p.match(POST_RE);
    const post = gm ? ex.posts.find((x) => x.slug === gm[1] && x.published) : undefined;
    if (cp) {
      html = cp.mode === 'html' ? buildHtmlPage(cp) : buildSimplePage(cp, reqLang);
      own = cp.mode !== 'html';
    } else if (post) {
      html = buildPost(post, reqLang);
      // the post text is already in the visitor's language; the header, menu, footer and the page's language and
      // direction (right-to-left for Arabic, Urdu, Persian) still come from the language's texts
      own = !reqLang;
    } else if (ex.html[p] && (!reqLang || !ownFiles)) html = ex.html[p]; // the English page's own HTML (each own language keeps its own file)
  }
  if (html === null) {
    // the page file: <path>/index.html in the language's folder (English for the added languages)
    const base = reqLang && ownFiles ? path.join(SITE_ROOT, reqLang) : EN_ROOT;
    const found = findFile(base, p);
    // a page that exists only in other languages (an article written in Arabic, a page not made in this language yet):
    // switching language opens it in a language it has (English first), never "page not found"
    if (!found && reqLang !== undefined) {
      const tryLangs = [DEFAULT_LANG, ...OWN_LANGS].filter((l) => l !== (reqLang || DEFAULT_LANG));
      for (const l of tryLangs) {
        const f = findFile(l === DEFAULT_LANG ? EN_ROOT : path.join(SITE_ROOT, l), p);
        if (f && f.endsWith('.html')) return { kind: 'redirect', status: 302, location: '/' + l + (p === '/' ? '' : p) + (search || '') };
      }
    }
    if (!found) {
      // the 404 page goes through the same steps as every page (header button, styling, admin texts, language)
      is404 = true;
      html = notFoundPage(reqLang && ownFiles ? reqLang : 'en');
      if (reqLang && ownFiles) own = true;
    } else {
      if (!found.endsWith('.html')) {
        return { kind: 'file', status: 200, path: found, mime: MIME[path.extname(found).toLowerCase()] || 'application/octet-stream', cache: 'public, max-age=86400' };
      }
      html = fs.readFileSync(found, 'utf8');
      if (reqLang && ownFiles) own = true; // the language's own finished file
    }
  }
  const styling = await src.styling();
  // the newest version of the site's own script and styles (browsers keep older ones otherwise)
  let page: string = withApplyButton(html as string, reqLang && ownFiles ? reqLang : 'en').replace(/\/bl-site\.(css|js)\?v=\d+"/g, (m, ext) => '/bl-site.' + ext + '?v=' + BL_ASSETS + '"');
  // the visa calculator page: its choices are worked out in the browser (as on brightlink.ae)
  if (/^\/visaCalculator\/?$/i.test(p)) page = page.replace('</body>', '<script src="/bl-calc.js?v=' + BL_ASSETS + '" defer></script></body>');
  // header with the menu and footer changed in Admin → Header, menu & footer (every page)
  const chromeLang = reqLang && ownFiles ? reqLang : 'en';
  if (changed && ex.chrome) {
    page = applyChrome(page, ex.chrome, chromeLang);
    // drop-down menus and the phone menu edited in the admin
    if (p === '/_bl-ui') page = applyMenus(page, ex.chrome.menus?.[chromeLang]);
  }
  if (Object.keys(govs).length) {
    const gm = p.match(POST_RE);
    if (gm && govs[gm[1]] && (!own || reqLang)) {
      if (govs[gm[1]].published === false) return notFound(reqLang);
      page = applyGuideOverride(page, guideIn(govs[gm[1]], reqLang));
    } else if (p === POSTS_BASE) {
      const tr: Record<string, GuideOverride> = {};
      for (const k of Object.keys(govs)) tr[k] = guideIn(govs[k], reqLang);
      page = applyIndexOverrides(page, tr);
    }
  }
  if (changed) {
    if (p === POSTS_BASE) page = injectPostCards(page, ex.posts.filter((x) => x.published), reqLang);
    const m = ex.meta[p];
    if (m && (m.title || m.description)) page = setHead(page, { title: m.title || undefined, description: m.description || undefined });
  }
  // cards linking to a page or guide hidden in the admin show the newest article instead (no "not found" links)
  {
    const hiddenPages = Object.keys(ex.meta).filter((k) => ex.meta[k]?.hidden);
    for (const k of Object.keys(govs)) if (govs[k].published === false) hiddenPages.push(POSTS_BASE + '/' + k);
    const others = hiddenPages.filter((k) => k !== p);
    if (others.length) page = swapHiddenCards(page, others, (ex.posts || []).filter((x) => x.published), reqLang, p === POSTS_BASE);
  }
  // texts changed in the admin: in English on the English page, in each language on its own page
  if (reqLang) page = own ? applyEditsEn(page, await src.edits(reqLang)) : translateHtml(page, reqLang, p, await src.edits(reqLang));
  else page = applyEditsEn(page, await src.edits('en'));
  page = applyStyling(page, p, styling);
  // right-to-left languages (Arabic, Urdu, Persian): the language list opens inside the screen, not off its left edge
  if (/<html[^>]*\sdir="rtl"/.test(page.slice(0, 600))) page = page.replace('</head>', '<style id="bl-rtl">' + RTL_CSS + '</style></head>');
  if (changed && ex.chrome?.rules?.length) page = applyRules(page, ex.chrome.rules);
  if (src.visual) {
    const v = (await src.visual())[p];
    if (v) page = applyVisual(page, v, reqLang || 'en');
  }
  if (is404) return { kind: 'html', status: 404, body: page };
  page = withAlternates(page, p === '/' ? '' : p, reqLang || DEFAULT_LANG);
  return { kind: 'html', status: 200, body: page };
}

const POST_RE = new RegExp('^' + POSTS_BASE.replace(/\//g, '\\/') + '\\/([a-z0-9-]+)$');

/** <path> as a file, <path>.html, or <path>/index.html under base (never outside it) */
export function findFile(base: string, p: string): string | null {
  let rel: string;
  try {
    rel = decodeURIComponent(p);
  } catch {
    return null;
  }
  const tries = rel === '/' || rel === '' ? ['/index.html'] : path.extname(rel) ? [rel] : [rel + '.html', rel.replace(/\/$/, '') + '/index.html'];
  for (const t of tries) {
    const fp = path.join(base, t);
    if (!fp.startsWith(SITE_ROOT + path.sep)) continue;
    try {
      if (fs.statSync(fp).isFile()) return fp;
    } catch {
      /* next */
    }
  }
  return null;
}

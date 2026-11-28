// Where each website page lives: brightlink.ae keeps one folder per language (site/public/<lang>/<page>/index.html).
// The admin works on the English pages under their address without the language (/services), like the server does.
import fs from 'fs';
import path from 'path';
import { SITE_ROOT, EN_ROOT, LANG_LIST } from './render';

const LANG_RE = new RegExp('^/(en|' + LANG_LIST.join('|') + ')(?=/|$)');

/** a page address without its language: /en/services -> /services, /en -> / */
export function stripLang(p: string) {
  const s = (p || '/').replace(LANG_RE, '') || '/';
  return s.length > 1 ? s.replace(/\/+$/, '') : s;
}

/** every English page of the website (from the sitemap), as addresses without the language */
export function englishPaths(): string[] {
  try {
    const sm = fs.readFileSync(path.join(SITE_ROOT, 'sitemap.xml'), 'utf8');
    const locs = [...sm.matchAll(/<loc>https?:\/\/[^/<]+([^<]*)<\/loc>/g)].map((m) => decodeURI(m[1] || '/'));
    const en = locs.filter((p) => /^\/en(\/|$)/.test(p)).map(stripLang);
    return [...new Set(en.length ? en : locs.map((p) => p.replace(/\/$/, '') || '/'))];
  } catch {
    return ['/'];
  }
}

/** the English file of a page (or null) */
export function englishFile(p: string): string | null {
  const rel = stripLang(p);
  const tries = rel === '/' ? ['index.html'] : [rel.slice(1) + '/index.html', rel.slice(1) + '.html'];
  for (const t of tries) {
    const f = path.join(EN_ROOT, t);
    if (f.startsWith(EN_ROOT + path.sep) && fs.existsSync(f)) return f;
  }
  return null;
}
export const englishExists = (p: string) => !!englishFile(p);
export function readEnglish(p: string) {
  const f = englishFile(p);
  try {
    return f ? fs.readFileSync(f, 'utf8') : '';
  } catch {
    return '';
  }
}

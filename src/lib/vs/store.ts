// Website data that the old server kept in JSON files (DATA_DIR) now lives in the Setting table,
import { SITE_EMAIL } from './site';
import type { PageVisual } from './visual-core';
// one row per store. A short cache keeps page rendering fast; saving clears it.
import { prisma } from '@/lib/db';
import type { Edits, GuideOverride, Styling } from './render';
import type { Chrome } from './builder';

export type VsPrice = { amount: number; currency: string };
export type VsSite = {
  whatsapp: string;
  email: string;
  notifyEmail: string;
  prices: Record<string, VsPrice>;
  /** the website's visa prices in AED (Admin → Visa prices); missing = the price in js/prices.js */
  dvpPrices?: Record<string, { visaFee: number; serviceFee: number }>;
  payments: { enabled: boolean; provider: string };
};
export type VsBlogPost = { slug: string; title: string; cat: string; excerpt: string; body: string; image: string; date: string; published: boolean };
/** Translation of a page or post into one language; manual = changed by hand (not replaced by "translate again") */
export type VsTr = { title?: string; subtitle?: string; crumb?: string; cat?: string; excerpt?: string; description?: string; body?: string; html?: string; manual?: boolean; at?: string };
/** A post added in the admin (shown with the guides, own page /blog/<slug>) */
export type VsPost = {
  slug: string;
  title: string;
  cat: string;
  excerpt: string;
  image: string;
  /** text in the editor format */
  body: string;
  /** or a finished HTML article (written by the Auto Publisher); then translations carry html too */
  html?: string;
  date: string;
  published: boolean;
  updatedAt?: string;
  /** Auto Publisher post this one comes from */
  autoId?: string;
  seoTitle?: string;
  tr?: Record<string, VsTr>;
};
/** A page added in the admin: "simple" = written in the editor, "html" = a full page (e.g. a copy of an existing page) */
export type VsPage = {
  slug: string;
  mode: 'simple' | 'html';
  title: string;
  subtitle: string;
  crumb: string;
  description: string;
  image: string;
  body: string;
  html?: string;
  published: boolean;
  updatedAt?: string;
  tr?: Record<string, VsTr>;
};
/** The website's own pages: hidden (deleted from the website), or a new browser title / Google description */
export type VsPageMeta = { hidden?: boolean; deleted?: boolean; title?: string; description?: string };
export type VsReview = { name: string; country: string; visa: string; rating: number; text: string; date: string; visible: boolean };

export const DEFAULT_PRICES: Record<string, VsPrice> = {};
export const DEFAULT_VS_SITE: VsSite = { whatsapp: '971566556645', email: SITE_EMAIL, notifyEmail: '', prices: DEFAULT_PRICES, payments: { enabled: false, provider: '' } };
export const DEFAULT_STYLING: Styling = { css: '', pages: {} };

/** Admin → Page styling: website colour variables, Google fonts, CSS for all pages and per page */
export type StylingStore = Styling & { vars?: Record<string, string>; googleFonts?: string[] };
export const STYLE_VARS: { key: string; label: string; def: string; kind: 'color' | 'text' }[] = [
  // brightlink.ae's own colour variables (from its stylesheet)
  { key: '--color-primary', label: 'Main red', def: '#e31e25', kind: 'color' },
  { key: '--color-primary-hover', label: 'Red (hover)', def: '#b40208', kind: 'color' },
  { key: '--color-primary-active', label: 'Deep red (pressed)', def: '#9a0e22', kind: 'color' },
  { key: '--color-accent', label: 'Accent', def: '#b40208', kind: 'color' },
  { key: '--color-ink', label: 'Text / headings', def: '#1b1d1d', kind: 'color' },
  { key: '--color-ink-deep', label: 'Dark sections', def: '#1b1d1d', kind: 'color' },
  { key: '--color-muted', label: 'Soft text', def: '#6b6b6b', kind: 'color' },
  { key: '--color-surface-soft', label: 'Light grey background', def: '#f4f4f4', kind: 'color' },
  { key: '--color-canvas', label: 'Page background', def: '#ffffff', kind: 'color' },
  { key: '--color-line', label: 'Lines / borders', def: '#eeeeee', kind: 'color' },
  { key: '--color-line-soft', label: 'Soft borders', def: '#d4d4d4', kind: 'color' },
  { key: '--font-body', label: 'Body font', def: '"Actay", "Space Grotesk", system-ui, sans-serif', kind: 'text' },
  { key: '--font-display', label: 'Heading font', def: '"Actay Wide", "Actay", "Space Grotesk", system-ui, sans-serif', kind: 'text' },
];

type Stores = {
  'vs.site': VsSite;
  'vs.content': Edits;
  'vs.guides': Record<string, GuideOverride>;
  'vs.styling': StylingStore;
  'vs.blog': VsBlogPost[];
  'vs.reviews': VsReview[];
  'vs.customerNotes': Record<string, string>;
  'vs.posts': VsPost[];
  'vs.pages': VsPage[];
  'vs.pageMeta': Record<string, VsPageMeta>;
  /** full HTML of a website page changed in Admin → Pages → HTML (path -> html) */
  'vs.html': Record<string, string>;
  /** header + menu, footer (all pages) and site-wide replacements */
  'vs.chrome': Chrome;
  /** Admin → Pages → Visual editor: changed texts, pictures, colours and sizes (page path -> place -> change) */
  'vs.visual': Record<string, PageVisual>;
};
const DEFAULTS: Stores = {
  'vs.site': DEFAULT_VS_SITE,
  'vs.content': {},
  'vs.guides': {},
  'vs.styling': DEFAULT_STYLING,
  'vs.blog': [],
  'vs.reviews': [],
  'vs.customerNotes': {},
  'vs.posts': [],
  'vs.pages': [],
  'vs.pageMeta': {},
  'vs.html': {},
  'vs.chrome': {},
  'vs.visual': {},
};

const cache = new Map<string, { at: number; v: unknown }>();
const TTL = 5_000;

export async function getVs<K extends keyof Stores>(key: K): Promise<Stores[K]> {
  const c = cache.get(key);
  if (c && Date.now() - c.at < TTL) return c.v as Stores[K];
  let v: Stores[K] = structuredClone(DEFAULTS[key]);
  try {
    const row = await prisma.setting.findUnique({ where: { key } });
    if (row) {
      const parsed = JSON.parse(row.value);
      v = Array.isArray(DEFAULTS[key]) ? parsed : { ...(DEFAULTS[key] as object), ...parsed };
    }
  } catch {
    /* table not ready: defaults */
  }
  if (key === 'vs.site') {
    const s = v as VsSite;
    s.payments = { ...DEFAULT_VS_SITE.payments, ...(s.payments || {}) };
    if (!s.prices || !Object.keys(s.prices).length) s.prices = DEFAULT_PRICES;
  }
  cache.set(key, { at: Date.now(), v });
  return v;
}

export async function saveVs<K extends keyof Stores>(key: K, value: Stores[K]) {
  const json = JSON.stringify(value);
  await prisma.setting.upsert({ where: { key }, update: { value: json }, create: { key, value: json } });
  cache.delete(key);
  contentVer++;
}
/** goes up on every website change saved in the admin (finished pages kept in memory are then built again) */
let contentVer = 0;
export function contentVersion() { return contentVer; }

/** The text edits for one language (Admin → Website texts) */
export async function editsFor(lang: string) {
  const all = await getVs('vs.content');
  return all[lang] || {};
}

/** Styling for the public pages: colour variables, extra Google fonts and CSS from Admin → Page styling */
export async function stylingCss(): Promise<Styling | null> {
  const s = await getVs('vs.styling');
  const parts: string[] = [];
  const fonts = (s.googleFonts || []).map((f) => String(f).replace(/[^a-zA-Z0-9 ]/g, '').trim()).filter(Boolean).slice(0, 4);
  if (fonts.length) parts.push(`@import url('https://fonts.googleapis.com/css2?${fonts.map((f) => 'family=' + f.replace(/ /g, '+') + ':wght@400;600;700').join('&')}&display=swap');`);
  const def = Object.fromEntries(STYLE_VARS.map((v) => [v.key, v.def]));
  const vars = Object.entries(s.vars || {}).filter(([k, v]) => /^--[a-z0-9-]+$/i.test(k) && v && v.trim() && v.trim() !== def[k] && /^[#(),.%'"\w\s-]+$/.test(v));
  if (vars.length) parts.push(':root{' + vars.map(([k, v]) => `${k}:${v.trim()}`).join(';') + '}');
  if (s.css?.trim()) parts.push(s.css.trim());
  const css = parts.join('\n');
  const pages = s.pages || {};
  if (!css && !Object.values(pages).some((x) => x && x.trim())) return null;
  return { css, pages };
}

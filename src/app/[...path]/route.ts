// Every website page and file of brightlink.ae (all languages): served from site/public at the same addresses.
import fs from 'fs';
import path from 'path';
import { renderPage, NOT_FOUND_HTML, I18N_DIR, MIME, SITE_ROOT, LANG_LIST } from '@/lib/vs/render';
import { readStored } from '@/lib/upload';
import { editsFor, getVs, stylingCss, contentVersion } from '@/lib/vs/store';
import crypto from 'crypto';
import { logView } from '@/lib/vs/apps';
import { payReturn } from '@/lib/vs/pay';
import { siteSources } from '@/lib/vs/sources';
import { markPlaces } from '@/lib/vs/visual-core';
import { markSections, onlySection } from '@/lib/vs/builder';
import { siteSitemap } from '@/lib/vs/header-core';
import { cookies } from 'next/headers';
import { SESSION_COOKIE, verifySession } from '@/lib/jwt';
import { getChatConfig, widgetConfig } from '@/lib/chatbot/config';

// Finished pages kept in memory for a short time: a page is built once and then sent straight away.
// Any change saved in the admin builds it again at once; other changes (translations) show within a minute.
const PAGE_TTL = 60_000;
const pages = new Map<string, { at: number; ver: number; body: string; etag: string; status: number; mime?: string }>();
function remember(key: string, v: { body: string; status: number; mime?: string }) {
  const etag = 'W/"' + crypto.createHash('sha1').update(v.body).digest('base64url').slice(0, 20) + '"';
  if (pages.size > 200) pages.delete(pages.keys().next().value as string);
  const e = { ...v, etag, at: Date.now(), ver: contentVersion() };
  pages.set(key, e);
  return e;
}
function sendPage(req: Request, e: { body: string; etag: string; status: number; mime?: string }) {
  const h: Record<string, string> = { 'Content-Type': e.mime || 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' };
  if (e.etag) h.ETag = e.etag;
  if (e.etag && e.status === 200 && req.headers.get('if-none-match') === e.etag) return new Response(null, { status: 304, headers: h });
  return new Response(e.body, { status: e.status, headers: h });
}
/** how long browsers keep a website file: files whose name changes with every new version for a year, others a week */
function fileCache(p: string) {
  if (/^\/(bl\/_next\/static|_next\/static|fonts)\//.test(p)) return 'public, max-age=31536000, immutable';
  return 'public, max-age=604800, stale-while-revalidate=86400';
}

// the chat button and box in the visitor's language: [button, close, message, send]
const CHAT_LABELS: Record<string, [string, string, string, string]> = {
  en: ['Chat', 'Close chat', 'Type your message…', 'Send'],
  ar: ['دردشة', 'إغلاق الدردشة', 'اكتب رسالتك…', 'إرسال'],
  ru: ['Чат', 'Закрыть чат', 'Введите сообщение…', 'Отправить'],
  de: ['Chat', 'Chat schließen', 'Nachricht eingeben…', 'Senden'],
  es: ['Chat', 'Cerrar chat', 'Escribe tu mensaje…', 'Enviar'],
  fr: ['Chat', 'Fermer le chat', 'Écrivez votre message…', 'Envoyer'],
  tr: ['Sohbet', 'Sohbeti kapat', 'Mesajınızı yazın…', 'Gönder'],
  zh: ['聊天', '关闭聊天', '输入您的消息…', '发送'],
  ur: ['چیٹ', 'چیٹ بند کریں', 'اپنا پیغام لکھیں…', 'بھیجیں'],
  hi: ['चैट', 'चैट बंद करें', 'अपना संदेश लिखें…', 'भेजें'],
};

// The AI assistant (Admin → Website chat): only when switched on, its script takes over the site's own chat panel
const chatCache: { at: number; on: boolean; cfg: Awaited<ReturnType<typeof getChatConfig>> | null } = { at: 0, on: false, cfg: null };
async function withChat(html: string, pathname: string) {
  if (Date.now() - chatCache.at > 15_000) {
    const cfg = await getChatConfig().catch(() => null);
    chatCache.at = Date.now();
    chatCache.cfg = cfg;
    chatCache.on = !!cfg?.enabled;
  }
  if (!chatCache.on || !chatCache.cfg || pathname.includes('/_bl-ui')) return html;
  const lang = (pathname.match(/^\/([a-z]{2})(\/|$)/) || [])[1] || 'en';
  const conf = JSON.stringify(widgetConfig(chatCache.cfg, lang)).replace(/</g, '\\u003c');
  // brightlink.ae pages have no chat of their own: the button and panel the chat script works with
  const L = CHAT_LABELS[lang] || CHAT_LABELS.en;
  const name = String(chatCache.cfg.botName || 'Assistant').replace(/[<>&"]/g, '');
  const box = html.includes('id="chatPanel"') ? '' : `<link rel="stylesheet" href="/bl-chat.css?v=3"><button id="chatBtn" aria-label="${L[0]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="19" height="19"><path d="M21 11.5a8.5 8.5 0 01-8.5 8.5c-1.5 0-3-.4-4.2-1.1L3 20l1.1-5.3A8.5 8.5 0 1121 11.5z"/></svg>${L[0]}</button><div id="chatPanel" hidden><div class="chat-head"><img src="/brand/vs-emblem-64.png" alt=""><div><b>${name}</b><span></span></div><button id="chatClose" aria-label="${L[1]}">&times;</button></div><div class="chat-body" id="chatBody"></div><div class="chat-chips" id="chatChips"></div><form class="chat-input" id="chatForm"><input id="chatText" type="text" autocomplete="off" aria-label="${L[2]}" placeholder="${L[2]}"><button type="submit">${L[3]}</button></form></div>`;
  const tag = `${box}<script>window.VS_CHAT=${conf}</script><script src="/vs-chat.js?v=4" defer></script>`;
  const i = html.lastIndexOf('</body>');
  return i < 0 ? html + tag : html.slice(0, i) + tag + html.slice(i);
}

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const sources = siteSources;

async function handle(req: Request) {
  const url = new URL(req.url);
  const pathname = url.pathname;
  // Ziina sends visitors back to /pay/success or /<lang>/pay/success
  const pm = pathname.match(/^(?:\/[a-z]{2})?\/pay\/(success|cancel)$/);
  if (pm) return payReturn(pm[1] as 'success' | 'cancel', url);
  // translation dictionaries used by the site's script
  const im = pathname.match(/^\/i18n\/([a-z]{2})\.json$/);
  if (im) {
    const fp = path.join(I18N_DIR, im[1] + '.json');
    if (!fs.existsSync(fp)) return new Response(JSON.stringify({ ok: false }), { status: 404, headers: { 'Content-Type': 'application/json' } });
    // texts changed or added in Admin → Translations also reach the texts the site's script shows
    const ed = await editsFor(im[1]);
    if (Object.keys(ed).length) {
      try {
        const merged = { ...JSON.parse(fs.readFileSync(fp, 'utf8')), ...ed };
        return new Response(JSON.stringify(merged), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' } });
      } catch {
        /* unreadable file: serve as it is */
      }
    }
    return new Response(fs.readFileSync(fp), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' } });
  }
  // pictures from Admin → Media library
  const mm = pathname.match(/^\/media\/([A-Za-z0-9._-]+)$/);
  if (mm) {
    const buf = await readStored('media/' + mm[1]);
    if (!buf) return new Response(JSON.stringify({ ok: false }), { status: 404, headers: { 'Content-Type': 'application/json' } });
    return new Response(new Uint8Array(buf), { headers: { 'Content-Type': MIME[path.extname(mm[1]).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'public, max-age=86400' } });
  }
  // robots.txt: the website's own file when it has one, otherwise the rules for search engines with the sitemap
  if (pathname === '/robots.txt' && !fs.existsSync(path.join(SITE_ROOT, 'robots.txt'))) {
    const site = (process.env.NEXT_PUBLIC_SITE_URL || url.origin).replace(/\/+$/, '');
    const txt = `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /portal\nDisallow: /portal-login\nDisallow: /portal-reset\n\nSitemap: ${site}/sitemap.xml\n`;
    return new Response(txt, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
  }
  const editing = url.searchParams.get('vs-edit') === '1' || url.searchParams.has('vs-only');
  const key = pathname + url.search;
  const hit = !editing && req.method !== 'POST' ? pages.get(key) : undefined;
  if (hit && Date.now() - hit.at < PAGE_TTL && hit.ver === contentVersion()) {
    if (hit.status === 200 && req.method === 'GET' && !hit.mime) logView(pathname).catch(() => {});
    return sendPage(req, hit);
  }
  try {
    const r = await renderPage(pathname, url.search, sources);
    if (r.kind === 'redirect') return new Response(null, { status: r.status, headers: { Location: r.location } });
    // the sitemap: without the client login pages
    if (pathname === '/sitemap.xml' && (r.kind === 'file' || r.status === 200)) {
      const xml = siteSitemap(r.kind === 'file' ? fs.readFileSync(r.path, 'utf8') : r.body);
      return new Response(xml, { status: 200, headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'no-cache' } });
    }
    if (r.kind === 'file') {
      const body = fs.readFileSync(r.path);
      return new Response(new Uint8Array(body), { status: 200, headers: { 'Content-Type': r.mime, 'Cache-Control': fileCache(pathname) } });
    }
    if (r.status === 200 && req.method === 'GET') logView(pathname).catch(() => {});
    if (r.status === 200 && !r.mime) r.body = await withChat(r.body, pathname);
    // Admin → Pages → Visual editor: the page with the place of every element and the editor's script (team only)
    if (r.status === 200 && !r.mime && url.searchParams.get('vs-edit') === '1') {
      const s = await verifySession((await cookies()).get(SESSION_COOKIE)?.value).catch(() => null);
      if (s && (s.role === 'ADMIN' || s.role === 'EDITOR')) {
        let body = markSections(markPlaces(r.body));
        const tag = `<script src="/vs-edit.js?v=8" data-langs="en,${LANG_LIST.join(',')}" defer></script>`;
        const i = body.lastIndexOf('</body>');
        body = i < 0 ? body + tag : body.slice(0, i) + tag + body.slice(i);
        return new Response(body, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
      }
    }
    // Admin → add a section: a preview of one section of a page (team only)
    if (r.status === 200 && !r.mime && url.searchParams.has('vs-only')) {
      const s = await verifySession((await cookies()).get(SESSION_COOKIE)?.value).catch(() => null);
      if (s && (s.role === 'ADMIN' || s.role === 'EDITOR')) {
        return new Response(onlySection(r.body, Number(url.searchParams.get('vs-only'))), { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
      }
    }
    if (editing) return new Response(r.body, { status: r.status, headers: { 'Content-Type': r.mime || 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
    // pages that depend on the address's query (?x=…) are not kept, so the memory stays small
    const e = { body: r.body, status: r.status, mime: r.mime };
    return sendPage(req, url.search && r.status === 200 ? { ...e, etag: '' } : remember(key, e));
  } catch (e) {
    console.error('[page]', pathname, (e as Error).message);
    return new Response(NOT_FOUND_HTML, { status: 500, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
}

export const GET = handle;
export async function HEAD(req: Request) {
  const r = await handle(req);
  return new Response(null, { status: r.status, headers: r.headers });
}

// Website header (every page, every language): the account icon in place of the "Express Visa" button, with a
// small menu — "Log in" (signed in: "My dashboard") and "Track Application", which leaves the menu bar.
// No imports: the CI page comparison runs the same function on the finished files.

export const ACCT_TEXT: Record<string, { login: string; dash: string; menu: string }> = {
  en: { login: 'Log in', dash: 'My dashboard', menu: 'My account' },
  ar: { login: 'تسجيل الدخول', dash: 'لوحة التحكم', menu: 'حسابي' },
  ru: { login: 'Войти', dash: 'Личный кабинет', menu: 'Мой аккаунт' },
  de: { login: 'Anmelden', dash: 'Mein Dashboard', menu: 'Mein Konto' },
  es: { login: 'Iniciar sesión', dash: 'Mi panel', menu: 'Mi cuenta' },
  fr: { login: 'Se connecter', dash: 'Mon tableau de bord', menu: 'Mon compte' },
  tr: { login: 'Giriş yap', dash: 'Panelim', menu: 'Hesabım' },
  zh: { login: '登录', dash: '我的面板', menu: '我的账户' },
  ur: { login: 'لاگ ان', dash: 'میرا ڈیش بورڈ', menu: 'میرا اکاؤنٹ' },
  hi: { login: 'लॉग इन', dash: 'मेरा डैशबोर्ड', menu: 'मेरा खाता' },
};

const USER_SVG =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>';
export const HEADER_CSS = '<link rel="stylesheet" href="/vs-header.css?v=5">';
export const HEADER_JS = '<script src="/vs-header.js?v=3" defer></script>';

const EXPRESS_RE = /<a class="btn btn-gold btn-sm btn-express"[^>]*>[\s\S]*?<\/a>/;
const TRACK_RE = /\s*<a href="([^"]*)" data-nav="track" class="nav-track"([^>]*)>([\s\S]*?)<\/a>/;

const APPLY_RE = /\s*<a href="[^"]*" data-nav="apply"[^>]*>[\s\S]*?<\/a>/;

/** "Apply" moved to the end of a menu (after the last link of the nav that starts at navStart, before endMark) */
function applyLast(html: string, navStart: string, endMark: string): string {
  const a = html.indexOf(navStart);
  if (a < 0) return html;
  const close = html.indexOf('</nav>', a);
  let b = html.indexOf(endMark, a);
  if (close < 0 || b < 0 || b > close) b = close;
  const part = html.slice(a, b);
  const m = APPLY_RE.exec(part);
  if (!m) return html;
  const rest = part.slice(0, m.index) + part.slice(m.index + m[0].length);
  const tail = rest.replace(/\s*$/, '');
  const ws = rest.slice(tail.length);
  return html.slice(0, a) + tail + m[0] + ws + html.slice(b);
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** The page with the account icon and menu (unchanged when the page has no such header) */
export function siteHeader(html: string, lang: string): string {
  if (!EXPRESS_RE.test(html)) return html;
  const t = ACCT_TEXT[lang] || ACCT_TEXT.en;
  let trackHref = lang === 'en' ? '/track' : '/' + lang + '/track';
  let trackText = 'Track Application';
  let trackAttrs = ' data-i18n="nav.track"';
  let out = html;
  const tm = TRACK_RE.exec(out);
  if (tm) {
    trackHref = tm[1];
    trackAttrs = tm[2].replace(/\s*class="[^"]*"/, '');
    trackText = tm[3];
    out = out.slice(0, tm.index) + out.slice(tm.index + tm[0].length);
  }
  const box =
    `<div class="vs-acct-wrap">` +
    `<button type="button" class="vs-acct" aria-haspopup="true" aria-expanded="false" aria-label="${esc(t.menu)}" title="${esc(t.menu)}">${USER_SVG}<span class="vs-acct-dot" aria-hidden="true"></span></button>` +
    `<div class="vs-acct-menu" role="menu">` +
    `<a role="menuitem" class="vs-acct-go" href="/portal-login" data-in="${esc(t.dash)}">${USER_SVG}<span>${t.login}</span></a>` +
    `<a role="menuitem" class="vs-acct-track" href="${trackHref}"${trackAttrs}>${trackText}</a>` +
    `</div></div>`;
  out = out.replace(EXPRESS_RE, () => box);
  out = applyLast(out, '<nav class="main-nav"', '</nav>');
  out = applyLast(out, '<nav class="mobile-nav"', '<a class="btn');
  // the apply script is served with a fix (siteScript): a new address so no old copy is kept anywhere
  out = out.replace(/(js\/apply\.js\?v=)([A-Za-z0-9]+)(?=["'])/g, `$1$2${APPLY_FIX}`);
  const h = out.indexOf('</head>');
  if (h >= 0) out = out.slice(0, h) + HEADER_CSS + out.slice(h);
  const b = out.lastIndexOf('</body>');
  out = b < 0 ? out + HEADER_JS : out.slice(0, b) + HEADER_JS + out.slice(b);
  return out;
}

const APPLY_FIX = '-f2';

/** The site's scripts with their fixes: on the apply page an empty country choice ("Travelling from" is optional)
 *  stopped "Review everything" and "Submit" with an error */
export function siteScript(pathname: string, js: string): string {
  if (pathname !== '/js/apply.js') return js;
  // a failed save shows its reason (the server's code, or the browser's network error) under the usual message
  js = js.replace('throw new Error("save-failed");', 'throw new Error("save-failed:" + ((data && data.error) || ("HTTP " + resp.status)));');
  js = js.replace(
    /else showSubmitError\(T\("ap\.submit_error",\s*("[^"]*")\)\);/,
    (_m, text) =>
      'else showSubmitError(T("ap.submit_error", ' + text + ') + (function (m) {' +
      ' if (m.indexOf("save-failed:") === 0) m = m.slice(12);' +
      ' if (m === "rate-limited") return " Too many tries from this connection, please wait one minute.";' +
      ' if (m === "missing-fields") return " Please check your name and email in step 2.";' +
      ' return m && m !== "save-failed" ? " (" + m + ")" : ""; })(msg));'
  );
  return js.replace(
    /function countryName\(sel\)\s*\{[^{}]*\}/,
    'function countryName(sel) { var c = sel && sel.get ? sel.get() : null; return c && c.name ? c.name : "—"; }'
  );
}

/** The sitemap without the client login pages (a login link page is not for search engines) */
export function siteSitemap(xml: string): string {
  return xml.replace(/\s*<url>\s*<loc>[^<]*\/(?:portal|portal-login|portal-reset)<\/loc>[\s\S]*?<\/url>/g, '');
}

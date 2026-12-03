// Brightlink: the 404 page — the website's own header and footer around a search, the main routes and WhatsApp
import fs from 'fs';
import path from 'path';
import { OWN_LANGS, RTL_LANGS } from './site';
const esc = (s: string) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');

const NOT_FOUND_STRINGS: Record<string, Record<string, string>> = {
  en: { title: "Page not found", heading: "This page doesn't exist", msg: "The page you're looking for doesn't exist or was moved. Here are the pages most visitors need:", home: "Go to homepage", visas: "View visa types", apply: "Apply now", track: "Track your application", help: "Need help? Chat with us on WhatsApp", terms: "Terms & Conditions", refund: "Refund Policy" },
  ar: { title: "الصفحة غير موجودة", heading: "هذه الصفحة غير موجودة", msg: "الصفحة التي تبحث عنها غير موجودة أو تم نقلها. إليك الصفحات التي يحتاجها معظم الزوار:", home: "العودة إلى الصفحة الرئيسية", visas: "عرض أنواع التأشيرات", apply: "قدّم الآن", track: "تتبّع طلبك", help: "تحتاج مساعدة؟ تحدث معنا على واتساب", terms: "الشروط والأحكام", refund: "سياسة الاسترداد" },
  de: { title: "Seite nicht gefunden", heading: "Diese Seite existiert nicht", msg: "Die gesuchte Seite existiert nicht oder wurde verschoben. Hier sind die Seiten, die die meisten Besucher brauchen:", home: "Zur Startseite", visas: "Visatypen ansehen", apply: "Jetzt beantragen", track: "Antrag verfolgen", help: "Brauchen Sie Hilfe? Schreiben Sie uns auf WhatsApp", terms: "Allgemeine Geschäftsbedingungen", refund: "Erstattungsrichtlinie" },
  es: { title: "Página no encontrada", heading: "Esta página no existe", msg: "La página que buscas no existe o fue movida. Estas son las páginas que más necesitan los visitantes:", home: "Ir a la página principal", visas: "Ver tipos de visa", apply: "Solicitar ahora", track: "Rastrear tu solicitud", help: "¿Necesitas ayuda? Escríbenos por WhatsApp", terms: "Términos y condiciones", refund: "Política de reembolso" },
  fr: { title: "Page introuvable", heading: "Cette page n'existe pas", msg: "La page que vous cherchez n'existe pas ou a été déplacée. Voici les pages dont la plupart des visiteurs ont besoin :", home: "Retour à l'accueil", visas: "Voir les types de visa", apply: "Faire une demande", track: "Suivre votre demande", help: "Besoin d'aide ? Écrivez-nous sur WhatsApp", terms: "Conditions générales", refund: "Politique de remboursement" },
  hi: { title: "पृष्ठ नहीं मिला", heading: "यह पृष्ठ मौजूद नहीं है", msg: "आप जिस पृष्ठ को खोज रहे हैं वह मौजूद नहीं है या हटा दिया गया है। अधिकांश आगंतुकों को ये पृष्ठ चाहिए:", home: "होमपेज पर जाएं", visas: "वीज़ा के प्रकार देखें", apply: "अभी आवेदन करें", track: "अपना आवेदन ट्रैक करें", help: "मदद चाहिए? WhatsApp पर हमसे चैट करें", terms: "नियम और शर्तें", refund: "धनवापसी नीति" },
  ru: { title: "Страница не найдена", heading: "Эта страница не существует", msg: "Страница, которую вы ищете, не существует или была перемещена. Вот страницы, которые чаще всего нужны посетителям:", home: "На главную", visas: "Посмотреть типы виз", apply: "Подать заявку", track: "Отследить заявку", help: "Нужна помощь? Напишите нам в WhatsApp", terms: "Условия использования", refund: "Политика возврата" },
  tr: { title: "Sayfa bulunamadı", heading: "Bu sayfa mevcut değil", msg: "Aradığınız sayfa mevcut değil veya taşınmış. Ziyaretçilerin en çok ihtiyaç duyduğu sayfalar:", home: "Ana sayfaya git", visas: "Vize türlerini görüntüle", apply: "Şimdi başvur", track: "Başvurunu takip et", help: "Yardıma mı ihtiyacınız var? WhatsApp'tan bize yazın", terms: "Şartlar ve Koşullar", refund: "İade Politikası" },
  ur: { title: "صفحہ نہیں ملا", heading: "یہ صفحہ موجود نہیں ہے", msg: "آپ جس صفحے کو تلاش کر رہے ہیں وہ موجود نہیں ہے یا منتقل کر دیا گیا ہے۔ زیادہ تر زائرین کو یہ صفحات چاہیے:", home: "ہوم پیج پر جائیں", visas: "ویزا کی اقسام دیکھیں", apply: "ابھی درخواست دیں", track: "اپنی درخواست ٹریک کریں", help: "مدد چاہیے؟ WhatsApp پر ہم سے چیٹ کریں", terms: "شرائط و ضوابط", refund: "رقم واپسی کی پالیسی" },
  zh: { title: "未找到页面", heading: "此页面不存在", msg: "您要查找的页面不存在或已被移动。以下是大多数访客需要的页面：", home: "返回首页", visas: "查看签证类型", apply: "立即申请", track: "查询申请进度", help: "需要帮助？请在 WhatsApp 上与我们联系", terms: "条款与条件", refund: "退款政策" },
};
const NOT_FOUND_RTL = new Set(["ar", "ur"]);

function simpleNotFoundPage(lang: string) {
  const s = NOT_FOUND_STRINGS[lang] || NOT_FOUND_STRINGS.en;
  const pre = lang === "en" ? "" : "/" + lang;
  const dir = NOT_FOUND_RTL.has(lang) ? ' dir="rtl"' : "";
  return `<!DOCTYPE html>
<html lang="${lang}"${dir}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(s.title)} · Brightlink</title>
<meta name="robots" content="noindex, nofollow">
<link rel="icon" type="image/svg+xml" href="/assets/favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/tokens.css">
<link rel="stylesheet" href="/css/main.css">
<style>
.nf-head { background: var(--paper); border-bottom: 1px solid var(--gold-line); }
.nf-head .wrap { display: flex; align-items: center; justify-content: space-between; padding: 14px 20px; max-width: 1180px; margin: 0 auto; }
.nf-head img { height: 44px; display: block; }
.nf-head nav { display: flex; gap: 22px; align-items: center; }
.nf-head nav a { color: var(--ink); text-decoration: none; font-weight: 600; font-size: 14.5px; }
.nf-wrap { max-width: 760px; margin: 0 auto; padding: 64px 20px 80px; text-align: center; }
.nf-num { font-family: "Space Grotesk", system-ui, sans-serif; font-size: clamp(96px, 22vw, 180px); font-weight: 700; line-height: .9; background: var(--gold-grad); -webkit-background-clip: text; background-clip: text; color: transparent; }
.nf-wrap h1 { font-size: clamp(26px, 4vw, 36px); margin: 8px 0 12px; color: var(--emerald-deep); }
.nf-wrap p { color: var(--mut); font-size: 17px; max-width: 560px; margin: 0 auto 28px; }
.nf-links { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; margin-bottom: 34px; }
.nf-help { font-size: 15px; }
.nf-help a { color: var(--emerald); font-weight: 700; }
.nf-foot { border-top: 1px solid var(--gold-line); padding: 22px 20px; text-align: center; color: var(--mut); font-size: 13.5px; }
.nf-foot a { color: var(--mut); }
@media (max-width: 640px) { .nf-head nav a:not(.btn) { display: none; } }
</style>
</head>
<body>
<header class="nf-head"><div class="wrap">
<a href="${pre}/" aria-label="Brightlink — home"><img src="/assets/logo.svg" alt="Brightlink"></a>
<nav><a href="${pre}/">${esc(s.home)}</a><a href="${pre}/visa-types">${esc(s.visas)}</a><a href="${pre}/track">${esc(s.track)}</a><a class="btn btn-gold btn-sm" href="${pre}/apply">${esc(s.apply)}</a></nav>
</div></header>
<main class="nf-wrap">
<div class="nf-num">404</div>
<h1>${esc(s.heading)}</h1>
<p>${esc(s.msg)}</p>
<div class="nf-links">
<a class="btn btn-gold" href="${pre}/">${esc(s.home)}</a>
<a class="btn btn-emerald" href="${pre}/visa-types">${esc(s.visas)}</a>
<a class="btn btn-outline" href="${pre}/apply">${esc(s.apply)}</a>
<a class="btn btn-ghost-light" href="${pre}/track">${esc(s.track)}</a>
</div>
<p class="nf-help">${esc(s.help)} — <a href="https://wa.me/971566556645" target="_blank" rel="noopener">WhatsApp +971 56 655 6645</a></p>
</main>
<footer class="nf-foot">© 2026 Brightlink · Brightlink Management Consultancy LLC · <a href="${pre}/terms">${esc(s.terms)}</a> · <a href="${pre}/refund">${esc(s.refund)}</a></footer>
</body>
</html>`;
}


// ---------- the website's own 404 ----------
type T = { kicker: string; heading: string; em: string; msg: string; search: string; none: string; home: string; golden: string; goldenD: string; setup: string; setupD: string; visas: string; visasD: string; services: string; servicesD: string; contact: string; contactD: string; apply: string; applyD: string; wa: string };
const T404: Record<string, T> = {
  en: { kicker: 'Error 404 · Page not found', heading: 'This page took a', em: 'different route', msg: 'The address may have changed or the page was moved. Search below, or go straight to what most visitors need.', search: 'Search Golden Visa, free zone, attestation…', none: 'No results — try another word or', home: 'Back to homepage', golden: 'Golden Visa', goldenD: '10-year UAE residency', setup: 'Business Setup', setupD: 'Mainland, free zone & offshore', visas: 'UAE Visas', visasD: 'Work, family & investor visas', services: 'All Services', servicesD: 'PRO, tax, banking & legal', contact: 'Contact Us', contactD: 'Talk to an advisor', apply: 'Apply Online', applyD: 'Start your application', wa: 'WhatsApp an advisor' },
  ar: { kicker: 'خطأ 404 · الصفحة غير موجودة', heading: 'هذه الصفحة سلكت', em: 'طريقاً آخر', msg: 'ربما تغيّر العنوان أو نُقلت الصفحة. ابحث أدناه أو انتقل مباشرة إلى ما يحتاجه معظم الزوار.', search: 'ابحث: الإقامة الذهبية، المنطقة الحرة، التصديق…', none: 'لا توجد نتائج — جرّب كلمة أخرى أو', home: 'العودة إلى الرئيسية', golden: 'الإقامة الذهبية', goldenD: 'إقامة لمدة 10 سنوات', setup: 'تأسيس الشركات', setupD: 'البر الرئيسي والمنطقة الحرة والأوفشور', visas: 'تأشيرات الإمارات', visasD: 'تأشيرات العمل والعائلة والمستثمر', services: 'جميع الخدمات', servicesD: 'الخدمات الحكومية والضرائب والبنوك', contact: 'اتصل بنا', contactD: 'تحدث مع مستشار', apply: 'قدّم الآن', applyD: 'ابدأ طلبك', wa: 'تواصل عبر واتساب' },
  ru: { kicker: 'Ошибка 404 · Страница не найдена', heading: 'Эта страница пошла', em: 'другим путём', msg: 'Адрес мог измениться или страница была перемещена. Воспользуйтесь поиском или перейдите в нужный раздел.', search: 'Поиск: золотая виза, свободная зона, легализация…', none: 'Ничего не найдено — попробуйте другое слово или', home: 'На главную', golden: 'Золотая виза', goldenD: 'ВНЖ ОАЭ на 10 лет', setup: 'Открытие бизнеса', setupD: 'Материк, фризона и офшор', visas: 'Визы ОАЭ', visasD: 'Рабочие, семейные и инвесторские', services: 'Все услуги', servicesD: 'PRO, налоги, банки и право', contact: 'Контакты', contactD: 'Поговорить с консультантом', apply: 'Подать заявку', applyD: 'Начать оформление', wa: 'Написать в WhatsApp' },
  de: { kicker: 'Fehler 404 · Seite nicht gefunden', heading: 'Diese Seite hat einen', em: 'anderen Weg genommen', msg: 'Die Adresse hat sich geändert oder die Seite wurde verschoben. Suchen Sie unten oder gehen Sie direkt zu den wichtigsten Seiten.', search: 'Suche: Golden Visa, Freihandelszone, Beglaubigung…', none: 'Keine Treffer — anderes Wort versuchen oder', home: 'Zur Startseite', golden: 'Golden Visa', goldenD: '10 Jahre Aufenthalt in den VAE', setup: 'Firmengründung', setupD: 'Festland, Freezone & Offshore', visas: 'VAE-Visa', visasD: 'Arbeits-, Familien- & Investorvisa', services: 'Alle Leistungen', servicesD: 'PRO, Steuern, Banken & Recht', contact: 'Kontakt', contactD: 'Mit einem Berater sprechen', apply: 'Online beantragen', applyD: 'Antrag starten', wa: 'WhatsApp-Beratung' },
  es: { kicker: 'Error 404 · Página no encontrada', heading: 'Esta página tomó', em: 'otro camino', msg: 'La dirección pudo cambiar o la página se movió. Busca abajo o ve directamente a lo que más necesitan los visitantes.', search: 'Buscar: Golden Visa, zona franca, legalización…', none: 'Sin resultados — prueba otra palabra o', home: 'Volver al inicio', golden: 'Golden Visa', goldenD: 'Residencia de 10 años', setup: 'Crear empresa', setupD: 'Mainland, zona franca y offshore', visas: 'Visados EAU', visasD: 'Trabajo, familia e inversor', services: 'Todos los servicios', servicesD: 'PRO, impuestos, banca y legal', contact: 'Contacto', contactD: 'Habla con un asesor', apply: 'Solicitar en línea', applyD: 'Empieza tu solicitud', wa: 'WhatsApp con un asesor' },
  fr: { kicker: 'Erreur 404 · Page introuvable', heading: 'Cette page a pris', em: 'un autre chemin', msg: "L'adresse a peut-être changé ou la page a été déplacée. Cherchez ci-dessous ou allez directement à l'essentiel.", search: 'Rechercher : Golden Visa, zone franche, légalisation…', none: 'Aucun résultat — essayez un autre mot ou', home: "Retour à l'accueil", golden: 'Golden Visa', goldenD: 'Résidence de 10 ans', setup: "Création d'entreprise", setupD: 'Mainland, zone franche et offshore', visas: 'Visas EAU', visasD: 'Travail, famille et investisseur', services: 'Tous les services', servicesD: 'PRO, fiscalité, banque et juridique', contact: 'Contact', contactD: 'Parler à un conseiller', apply: 'Demande en ligne', applyD: 'Commencer votre demande', wa: 'WhatsApp un conseiller' },
  tr: { kicker: 'Hata 404 · Sayfa bulunamadı', heading: 'Bu sayfa', em: 'başka bir yola saptı', msg: 'Adres değişmiş ya da sayfa taşınmış olabilir. Aşağıdan arayın veya en çok ihtiyaç duyulan sayfalara gidin.', search: 'Ara: Golden Visa, serbest bölge, tasdik…', none: 'Sonuç yok — başka bir kelime deneyin veya', home: 'Ana sayfaya dön', golden: 'Golden Visa', goldenD: '10 yıllık BAE oturumu', setup: 'Şirket Kuruluşu', setupD: 'Anakara, serbest bölge ve offshore', visas: 'BAE Vizeleri', visasD: 'Çalışma, aile ve yatırımcı', services: 'Tüm Hizmetler', servicesD: 'PRO, vergi, banka ve hukuk', contact: 'İletişim', contactD: 'Bir danışmanla konuşun', apply: 'Online Başvuru', applyD: 'Başvurunuzu başlatın', wa: 'WhatsApp danışman' },
  zh: { kicker: '错误 404 · 未找到页面', heading: '此页面已', em: '换了路线', msg: '地址可能已更改或页面已移动。请在下方搜索，或直接前往访客最常用的页面。', search: '搜索：黄金签证、自由区、认证…', none: '没有结果 — 请换个词或', home: '返回首页', golden: '黄金签证', goldenD: '阿联酋10年居留', setup: '公司注册', setupD: '本土、自由区与离岸', visas: '阿联酋签证', visasD: '工作、家庭与投资者签证', services: '全部服务', servicesD: 'PRO、税务、银行与法律', contact: '联系我们', contactD: '与顾问交谈', apply: '在线申请', applyD: '开始申请', wa: 'WhatsApp 咨询' },
};

const ICON: Record<string, string> = {
  crown: '<path d="m3 8 4.5 4L12 5l4.5 7L21 8l-2 11H5Z"/><path d="M5 19h14"/>',
  building: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/><path d="M16 9h2a2 2 0 0 1 2 2v10M2 21h20M8 7h4M8 11h4M8 15h4"/>',
  passport: '<rect x="5" y="2.5" width="14" height="19" rx="2"/><circle cx="12" cy="10" r="3.2"/><path d="M9 17.5h6"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5Z"/><path d="m3 13 9 5 9-5"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.5 7.2L4 20.5l1.3-4.7A8 8 0 1 1 21 12Z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/>',
  doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="m9 15 2 2 4-4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  home: '<path d="M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
};
const ic = (n: string, s = 24) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;

const ROOT = () => path.join(process.cwd(), 'site', 'public');
const cache: Record<string, string> = {};

/** title + address of every page of the language (for the search box) */
function pageIndex(lang: string): [string, string][] {
  const base = path.join(ROOT(), lang);
  const out: [string, string][] = [];
  const walk = (dir: string, depth: number) => {
    let names: string[] = [];
    try { names = fs.readdirSync(dir); } catch { return; }
    for (const n of names) {
      if (n.startsWith('_')) continue;
      const fp = path.join(dir, n);
      let st: fs.Stats;
      try { st = fs.statSync(fp); } catch { continue; }
      if (st.isDirectory() && depth < 6) walk(fp, depth + 1);
      else if (n === 'index.html' && dir !== base) {
        const head = fs.readFileSync(fp, 'utf8').slice(0, 6000);
        const m = head.match(/<title>([^<]*)<\/title>/);
        if (!m) continue;
        const t = m[1].replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').split(/\s[|·–—-]\s/)[0].trim();
        out.push([t, '/' + lang + '/' + path.relative(base, dir).split(path.sep).join('/')]);
      }
    }
  };
  walk(base, 0);
  return out.sort((a, b) => a[0].localeCompare(b[0]));
}

const CSS = `
.nf{position:relative;z-index:3;padding:150px 5vw 90px;text-align:center;color:#fff;background:radial-gradient(900px 520px at 50% 0%,rgba(227,30,37,.36),transparent 65%),linear-gradient(180deg,#1f1a1b,#121011)}
.nf-bg{position:absolute;inset:0;z-index:-1;overflow:hidden;background-image:repeating-linear-gradient(90deg,rgba(255,255,255,.035) 0 1px,transparent 1px 96px),repeating-linear-gradient(0deg,rgba(255,255,255,.025) 0 1px,transparent 1px 96px)}
.nf-ring{position:absolute;left:50%;top:210px;border-radius:50%;border:1px solid rgba(255,255,255,.09);transform:translate(-50%,-50%)}
.nf-ring.r1{width:440px;height:440px}.nf-ring.r2{width:680px;height:680px;border-style:dashed;animation:nf-spin 80s linear infinite}.nf-ring.r3{width:920px;height:920px;border-color:rgba(255,255,255,.05)}
.nf-chip{position:absolute;left:50%;top:210px;padding:7px 13px;border-radius:999px;background:rgba(30,24,25,.85);border:1px solid rgba(255,255,255,.14);font-size:12.5px;font-weight:700;color:rgba(255,255,255,.85);white-space:nowrap;display:flex;gap:7px;align-items:center;animation:nf-float 6s ease-in-out infinite}
.nf-chip:before{content:"";width:6px;height:6px;border-radius:50%;background:#e31e25;box-shadow:0 0 0 3px rgba(227,30,37,.25)}
.nf-chip.c1{transform:translate(-390px,-120px)}.nf-chip.c2{transform:translate(260px,-150px);animation-delay:-2s}.nf-chip.c3{transform:translate(-430px,90px);animation-delay:-4s}.nf-chip.c4{transform:translate(300px,80px);animation-delay:-1s}
.nf-in{position:relative;max-width:820px;margin:0 auto}
.nf-code{display:flex;justify-content:center;align-items:center;gap:clamp(6px,2vw,18px);font-weight:800;font-size:clamp(110px,19vw,210px);line-height:.9;letter-spacing:-.06em}
.nf-code>span:not(.nf-o){background:linear-gradient(180deg,#fff 30%,rgba(255,255,255,.3));-webkit-background-clip:text;background-clip:text;color:transparent}
.nf-o{width:.78em;height:.78em;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 35% 30%,#ff5a60,#e31e25 45%,#7d0307);box-shadow:0 30px 70px -18px rgba(227,30,37,.85),inset 0 2px 0 rgba(255,255,255,.3);animation:nf-float 5s ease-in-out infinite}
.nf-o svg{width:56%;height:56%;color:#fff;animation:nf-spin 26s linear infinite}
.nf-k{display:inline-block;margin-top:26px;font-size:12.5px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#ff6066}
.nf h1{font-weight:800;font-size:clamp(32px,4.6vw,56px);line-height:1.06;letter-spacing:-.03em;margin:12px 0 14px;color:#fff}
.nf h1 em{font-style:normal;color:#ff3b42}
.nf p{font-size:18px;line-height:1.6;color:rgba(255,255,255,.72);max-width:600px;margin:0 auto 26px}
.nf-s{position:relative;max-width:620px;margin:0 auto;text-align:start}
.nf-s label{display:flex;align-items:center;gap:10px;padding:8px 10px 8px 20px;border-radius:999px;background:#fff;color:#7a7072;border:2px solid transparent;box-shadow:0 24px 50px -24px rgba(0,0,0,.6);transition:border-color .2s,box-shadow .2s}
.nf-s label:focus-within{border-color:#e31e25;box-shadow:0 0 0 5px rgba(227,30,37,.22)}
.nf-s input{flex:1;min-width:0;border:0;outline:0;background:transparent;font:inherit;font-size:17px;padding:12px 4px;color:#1b1d1d}
.nf-res{position:absolute;left:0;right:0;top:calc(100% + 8px);z-index:20;list-style:none;margin:0;padding:8px;border-radius:22px;background:#fff;box-shadow:0 30px 60px -20px rgba(0,0,0,.55);max-height:340px;overflow:auto}
.nf-res a{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border-radius:14px;color:#1b1d1d;font-weight:700;font-size:15px;text-decoration:none}
.nf-res a small{flex:none;padding:4px 10px;border-radius:999px;background:#fff5f5;color:#b40208;font-size:12px;font-weight:700}
.nf-res a:hover,.nf-res a:focus{background:#fff5f5;color:#e31e25;outline:0}
.nf-res .nf-e{padding:14px;color:#6b6164;font-size:15px}.nf-res .nf-e a{display:inline;padding:0;color:#e31e25}
.nf-b{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;margin-top:24px}
.nf-b a{display:inline-flex;align-items:center;gap:9px;padding:15px 24px;border-radius:999px;font-weight:800;font-size:15.5px;text-decoration:none;transition:transform .25s,box-shadow .25s}
.nf-b a:hover{transform:translateY(-2px)}
.nf-b .p{background:#e31e25;color:#fff;box-shadow:0 16px 30px -12px rgba(227,30,37,.75)}
.nf-b .w{background:#25D366;color:#fff;box-shadow:0 16px 30px -12px rgba(37,211,102,.6)}
.nf-b svg{width:18px;height:18px}
.nf-q{position:relative;z-index:1;padding:clamp(50px,6vw,80px) 5vw 90px;background:#faf7f5}
.nf-g{max-width:1200px;margin:0 auto;display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
.nf-t{position:relative;display:grid;gap:4px;padding:26px;border-radius:24px;background:#fff;border:1px solid rgba(27,29,29,.07);color:#1b1d1d;text-decoration:none;text-align:start;transition:transform .35s cubic-bezier(.2,.8,.2,1),box-shadow .35s,border-color .35s}
.nf-t:hover{transform:translateY(-6px);border-color:rgba(227,30,37,.4);box-shadow:0 30px 56px -36px rgba(227,30,37,.6)}
.nf-ti{width:52px;height:52px;border-radius:16px;display:grid;place-items:center;margin-bottom:12px;color:#fff;background:linear-gradient(145deg,#ff4a50,#b40208);box-shadow:0 14px 26px -12px rgba(227,30,37,.7);transition:transform .35s}
.nf-t:hover .nf-ti{transform:rotate(-6deg) scale(1.06)}
.nf-t b{font-size:19px}.nf-t small{color:#6b6164;font-size:14.5px}
.nf-ta{position:absolute;inset-inline-end:22px;top:26px;color:#c9bfc2;transition:transform .3s,color .3s}
.nf-t:hover .nf-ta{color:#e31e25;transform:translateX(4px)}
[dir=rtl] .nf-ta svg{transform:scaleX(-1)}
@keyframes nf-float{0%,100%{translate:0 0}50%{translate:0 -12px}}
@keyframes nf-spin{to{rotate:360deg}}
@media (max-width:900px){.nf-g{grid-template-columns:1fr 1fr}.nf-chip{display:none}}
@media (max-width:560px){.nf-g{grid-template-columns:1fr}.nf{padding-top:120px}}
@media (prefers-reduced-motion:reduce){.nf *{animation:none!important}}
`;

const JS = `(function(){var q=document.getElementById('nf-q'),r=document.getElementById('nf-res'),ix=JSON.parse(document.getElementById('nf-ix').textContent),none=r.getAttribute('data-none'),ct=r.getAttribute('data-contact'),cl=r.getAttribute('data-cl');
function e(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;')}
function run(){var v=q.value.trim().toLowerCase();if(!v){r.hidden=true;return}var w=v.split(/\\s+/),o=[];for(var i=0;i<ix.length&&o.length<8;i++){var t=ix[i][0].toLowerCase()+' '+ix[i][1].replace(/[-/]/g,' ');if(w.every(function(x){return t.indexOf(x)>=0}))o.push(ix[i])}
r.innerHTML=o.length?o.map(function(x){var s=x[1].split('/')[2]||'';return '<li><a href="'+x[1]+'"><span>'+e(x[0])+'</span><small>'+e(s.replace(/-/g,' '))+'</small></a></li>'}).join(''):'<li class="nf-e">'+e(none)+' <a href="'+ct+'">'+e(cl)+'</a>.</li>';r.hidden=false}
q.addEventListener('input',run);q.addEventListener('focus',run);
q.addEventListener('keydown',function(ev){if(ev.key==='Enter'){ev.preventDefault();var a=r.querySelector('a');if(a)location.href=a.href}if(ev.key==='Escape')r.hidden=true});
document.addEventListener('click',function(ev){if(!ev.target.closest('.nf-s'))r.hidden=true})})();`;

function shell(lang: string): string | null {
  const own = OWN_LANGS.includes(lang) ? lang : 'en';
  if (cache[own] === undefined) {
    try { cache[own] = fs.readFileSync(path.join(ROOT(), own, 'index.html'), 'utf8'); } catch { cache[own] = ''; }
  }
  return cache[own] || null;
}

const PAGE_CACHE: Record<string, string> = {};

export function notFoundPage(lang: string) {
  if (PAGE_CACHE[lang]) return PAGE_CACHE[lang];
  try {
    const own = OWN_LANGS.includes(lang) ? lang : 'en';
    const home = shell(own);
    const a = home ? home.indexOf('<main') : -1;
    const b = home ? home.indexOf('</main>') : -1;
    if (!home || a < 0 || b < 0) return simpleNotFoundPage(lang);
    const s = T404[own] || T404.en;
    const pre = '/' + own;
    const tiles: [string, string, string, string][] = [
      ['crown', s.golden, pre + '/uae-golden-visa', s.goldenD],
      ['building', s.setup, pre + '/business-setup', s.setupD],
      ['passport', s.visas, pre + '/visas', s.visasD],
      ['layers', s.services, pre + '/services', s.servicesD],
      ['chat', s.contact, pre + '/contact-us', s.contactD],
      ['doc', s.apply, 'https://app.brightlink.ae/apply?w=1', s.applyD],
    ];
    const ix = JSON.stringify(pageIndex(own)).replace(/</g, '\\u003c');
    const main = `<main id="main" class="nf-main"><style>${CSS}</style>
<section class="nf"><div class="nf-bg" aria-hidden="true"><span class="nf-ring r1"></span><span class="nf-ring r2"></span><span class="nf-ring r3"></span>
<span class="nf-chip c1">${esc(s.golden)}</span><span class="nf-chip c2">${esc(s.setup)}</span><span class="nf-chip c3">${esc(s.visas)}</span><span class="nf-chip c4">${esc(s.services)}</span></div>
<div class="nf-in"><div class="nf-code" aria-hidden="true"><span>4</span><span class="nf-o">${ic('globe', 120)}</span><span>4</span></div>
<span class="nf-k">${esc(s.kicker)}</span>
<h1>${esc(s.heading)} <em>${esc(s.em)}</em></h1>
<p>${esc(s.msg)}</p>
<form class="nf-s" role="search" onsubmit="return false"><label>${ic('search', 20)}<input id="nf-q" type="search" placeholder="${esc(s.search)}" aria-label="${esc(s.search)}" autocomplete="off"></label>
<ul id="nf-res" class="nf-res" hidden data-none="${esc(s.none)}" data-contact="${pre}/contact-us" data-cl="${esc(s.contact)}"></ul></form>
<div class="nf-b"><a class="p" href="${pre}">${ic('home', 18)} ${esc(s.home)}</a><a class="w" href="https://wa.me/971566556645" target="_blank" rel="noopener">${esc(s.wa)}</a></div>
</div></section>
<section class="nf-q"><div class="nf-g">${tiles.map(([i, t, h, d]) => `<a class="nf-t" href="${h}"><span class="nf-ti">${ic(i)}</span><b>${esc(t)}</b><small>${esc(d)}</small><span class="nf-ta">${ic('arrow', 18)}</span></a>`).join('')}</div></section>
<script type="application/json" id="nf-ix">${ix}</script><script>${JS}</script>
</main>`;
    let page = home.slice(0, a) + main + home.slice(b + '</main>'.length);
    const title = (T404[own] || T404.en).kicker.split('·').pop()!.trim() + ' · Brightlink';
    page = page
      .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
      .replace(/<link rel="(canonical|alternate)"[^>]*>/g, '')
      .replace(/<meta name="robots"[^>]*>/g, '')
      .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')
      .replace('</head>', '<meta name="robots" content="noindex, follow"></head>');
    if (RTL_LANGS.includes(own) && !/<html[^>]*dir=/.test(page)) page = page.replace('<html', '<html dir="rtl"');
    PAGE_CACHE[lang] = page;
    return page;
  } catch {
    return simpleNotFoundPage(lang);
  }
}

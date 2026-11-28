// Brightlink: the branded 404 page, word for word as the old server (lib/../server.js notFoundPage)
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

export function notFoundPage(lang: string) {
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


/* brightlink.ae pages: menus, mobile menu, language list, FAQ, popups, cookie notice, forms and the
   on-scroll animations, the same as the website's own (the parts come from /<lang>/_bl-ui). */
(function () {
  'use strict';
  var d = document, html = d.documentElement;
  var OWN = ['en', 'ar', 'ru', 'de', 'es', 'fr', 'tr', 'zh'];
  var LANGS = [
    ['en', 'English'], ['ar', 'العربية'], ['ru', 'Русский'], ['de', 'Deutsch'], ['es', 'Español'], ['fr', 'Français'], ['tr', 'Türkçe'], ['zh', '中文'],
    ['hi', 'हिन्दी'], ['ur', 'اردو'], ['fa', 'فارسی'], ['it', 'Italiano'], ['pt', 'Português'], ['nl', 'Nederlands'], ['pl', 'Polski'],
    ['id', 'Bahasa Indonesia'], ['ja', '日本語'], ['ko', '한국어'], ['bn', 'বাংলা'], ['uk', 'Українська'], ['kk', 'Қазақша']
  ];
  var m = location.pathname.match(/^\/([a-z]{2})(\/|$)/);
  var lang = m ? m[1] : 'en';
  var rest = m ? location.pathname.slice(3) : location.pathname;

  // ---- parts of the page (menus, popups, texts), loaded once
  var uiPromise = null, parts = {}, texts = {};
  function ui() {
    if (!uiPromise) {
      uiPromise = fetch('/' + lang + '/_bl-ui', { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.text() : ''; })
        .then(function (t) {
          var doc = new DOMParser().parseFromString(t, 'text/html');
          doc.querySelectorAll('template[data-ui]').forEach(function (tp) { parts[tp.getAttribute('data-ui')] = tp.innerHTML; });
          var mt = doc.querySelector('template[data-ui="msg"]');
          if (mt) mt.content.querySelectorAll('i[data-k]').forEach(function (i) { texts[i.getAttribute('data-k')] = i.textContent; });
        })
        .catch(function () {});
    }
    return uiPromise;
  }
  function el(h) { var t = d.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild; }
  function t(k, fb) { return texts[k] || fb || ''; }

  // ---- appear on scroll (the website fades sections in as they come into view)
  function reveal(e) {
    var c = e.classList;
    c.remove('opacity-0'); c.add('opacity-100');
    [].slice.call(c).forEach(function (k) {
      var r = k.match(/^(-?)translate-([xy])-(\d+|1\/2)$/);
      if (r && r[3] !== '1/2') { c.remove(k); c.add('translate-' + r[2] + '-0'); }
      if (k === 'scale-0') { c.remove(k); c.add('scale-100'); }
    });
  }
  function isReveal(e) {
    var s = e.getAttribute('class') || '';
    return /(^|\s)opacity-0(\s|$)/.test(s) && (/motion-reduce:opacity-100/.test(s) || /duration-700/.test(s)) && !/group-hover:opacity|hover:opacity/.test(s);
  }
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (x) { if (x.isIntersecting) { reveal(x.target); io.unobserve(x.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 }) : null;
  function watch(root) {
    (root || d).querySelectorAll('[class*="opacity-0"]').forEach(function (e) { if (isReveal(e)) io ? io.observe(e) : reveal(e); });
  }

  // ---- open / close
  var open = null; // { btn, el, close }
  function closeOpen() { if (open) { var o = open; open = null; o.close(); } }
  function toggleCtl(btn) {
    var id = btn.getAttribute('aria-controls');
    if (open && open.btn === btn) { closeOpen(); return; }
    closeOpen();
    ui().then(function () {
      var h = parts['ctl:' + id];
      if (!h) return;
      var box = el(h);
      (id === 'mobile-nav' ? btn.closest('header') || btn.parentElement : btn.parentElement).appendChild(box);
      btn.setAttribute('aria-expanded', 'true');
      if (id === 'mobile-nav') { btn.setAttribute('aria-label', t('header.closeMenu', btn.getAttribute('aria-label'))); }
      watch(box);
      open = { btn: btn, el: box, close: function () { box.remove(); btn.setAttribute('aria-expanded', 'false'); } };
    });
  }
  function langList(btn) {
    if (open && open.btn === btn) { closeOpen(); return; }
    closeOpen();
    ui().then(function () {
      var h = parts.langs;
      if (!h) return;
      var box = el(h);
      var on = box.querySelector('li[aria-selected="true"]'), off = box.querySelector('li[aria-selected="false"]');
      if (!on || !off) return;
      box.innerHTML = '';
      box.style.maxHeight = 'min(70vh, 28rem)';
      box.style.overflowY = 'auto';
      LANGS.forEach(function (l) {
        var li = (l[0] === lang ? on : off).cloneNode(true);
        var sp = li.querySelectorAll('span');
        if (sp[0]) sp[0].textContent = l[1];
        if (sp[1]) sp[1].textContent = l[0].toUpperCase();
        li.querySelector('button').addEventListener('click', function () {
          try { localStorage.setItem('bl-lang', l[0]); } catch (e) {}
          location.href = '/' + l[0] + rest + location.search + location.hash;
        });
        box.appendChild(li);
      });
      btn.parentElement.appendChild(box);
      btn.setAttribute('aria-expanded', 'true');
      open = { btn: btn, el: box, close: function () { box.remove(); btn.setAttribute('aria-expanded', 'false'); } };
    });
  }
  function dialog(key, btn) {
    closeOpen();
    ui().then(function () {
      var h = parts[key];
      if (!h) return;
      var box = el(h);
      d.body.appendChild(box);
      var ov = html.style.overflow; html.style.overflow = 'hidden';
      var close = function () { box.remove(); html.style.overflow = ov; if (btn) btn.focus(); };
      box.addEventListener('click', function (e) {
        if (e.target === box || e.target.closest('button[aria-label]') && /close|закрыть|إغلاق|schließen|cerrar|fermer|kapat|关闭/i.test(e.target.closest('button[aria-label]').getAttribute('aria-label'))) { e.preventDefault(); closeOpen(); }
      });
      open = { btn: btn, el: box, close: close };
    });
  }

  // ---- page sections: a tab or choice shows the section as the website shows it after that press
  var pagePromise = null, pageParts = {};
  function pageUi() {
    if (!pagePromise) pagePromise = fetch('/' + lang + '/_bl-ui/p' + (rest === '/' ? '' : rest.replace(/\/+$/, '')), { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (t) { new DOMParser().parseFromString(t, 'text/html').querySelectorAll('template[data-ui]').forEach(function (tp) { pageParts[tp.getAttribute('data-ui')] = tp.innerHTML; }); })
      .catch(function () {});
    return pagePromise;
  }
  function norm(x) { return (x || '').split(/\s+/).join(' ').trim().slice(0, 60); }
  function sectionPress(b) {
    var sec = b.closest('section');
    if (!sec) return false;
    var si = [].indexOf.call(d.querySelectorAll('section'), sec);
    var key = 'sec:' + si + ':' + norm(b.innerText || b.getAttribute('aria-label'));
    pageUi().then(function () {
      var h = pageParts[key];
      if (!h) return;
      var n = el(h);
      var y = window.scrollY;
      sec.replaceWith(n);
      n.querySelectorAll('[class*="opacity-0"]').forEach(function (e) { if (isReveal(e)) reveal(e); });
      window.scrollTo(0, y);
    });
    return true;
  }

  // ---- phone menu: Services, Business Setup and Golden Visa open their own list; "Back" returns
  function mobilePress(b) {
    var nav = b.closest('#mobile-nav');
    if (!nav || !open) return false;
    var i = [].indexOf.call(nav.querySelectorAll('button'), b);
    var sub = nav.getAttribute('data-bl-sub');
    var h = sub ? (i === 0 ? parts['ctl:mobile-nav'] : null) : parts['mob:' + i];
    if (!h) return false;
    var n = el(h);
    if (!sub) n.setAttribute('data-bl-sub', String(i));
    nav.replaceWith(n);
    open.el = n;
    open.close = (function (btn) { return function () { n.remove(); btn.setAttribute('aria-expanded', 'false'); }; })(open.btn);
    return true;
  }

  // ---- FAQ (one answer open at a time, like the website)
  var ICON_ON = ['rotate-45', 'bg-primary', 'text-white'], ICON_OFF = ['bg-ink/5', 'text-ink'];
  var CARD_ON = ['border-primary/30', 'shadow-lg', 'shadow-primary/5'], CARD_OFF = ['border-line-soft/60'];
  function setFaq(q, on) {
    var a = d.getElementById(q.getAttribute('aria-controls'));
    q.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (a) { a.classList.toggle('grid-rows-[1fr]', on); a.classList.toggle('grid-rows-[0fr]', !on); }
    var ic = q.querySelector('span.grid') || q.lastElementChild;
    if (ic) { ICON_ON.forEach(function (c) { ic.classList.toggle(c, on); }); ICON_OFF.forEach(function (c) { ic.classList.toggle(c, !on); }); }
    var card = q.closest('h3') && q.closest('h3').parentElement;
    if (card && /rounded-2xl/.test(card.className)) { CARD_ON.forEach(function (c) { card.classList.toggle(c, on); }); CARD_OFF.forEach(function (c) { card.classList.toggle(c, !on); }); }
  }
  function faq(q) {
    var on = q.getAttribute('aria-expanded') !== 'true';
    var list = q.closest('.space-y-3') || q.closest('section') || d;
    if (on) list.querySelectorAll('button[aria-expanded="true"][aria-controls*="-a-"]').forEach(function (o) { if (o !== q) setFaq(o, false); });
    setFaq(q, on);
  }
  // learn the closed look of a card from the page itself (the website shows one open, the rest closed)
  function learnFaq() {
    var closed = d.querySelector('button[aria-expanded="false"][aria-controls*="-a-"]');
    if (!closed) return;
    var ic = closed.querySelector('span.grid') || closed.lastElementChild, card = closed.closest('h3') && closed.closest('h3').parentElement;
    var openB = d.querySelector('button[aria-expanded="true"][aria-controls*="-a-"]');
    if (ic && openB) {
      var oc = (openB.querySelector('span.grid') || openB.lastElementChild).classList, cc = ic.classList;
      ICON_ON = [].filter.call(oc, function (c) { return !cc.contains(c); });
      ICON_OFF = [].filter.call(cc, function (c) { return !oc.contains(c); });
      var ocard = openB.closest('h3') && openB.closest('h3').parentElement;
      if (card && ocard) {
        CARD_ON = [].filter.call(ocard.classList, function (c) { return !card.classList.contains(c); });
        CARD_OFF = [].filter.call(card.classList, function (c) { return !ocard.classList.contains(c); });
      }
    }
  }

  // ---- cookie notice
  var CK = 'bl-cookie-consent';
  function cookieBox() { var h = d.getElementById('cookie-banner-title'); return h && h.closest('[role="dialog"]'); }
  function cookie() {
    var box = cookieBox();
    if (!box) return;
    var saved = null;
    try { saved = localStorage.getItem(CK); } catch (e) {}
    if (saved) { box.remove(); return; }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      var choice = {};
      box.querySelectorAll('input[type="checkbox"]').forEach(function (i) { choice[i.name] = i.checked; });
      var txt = (b.textContent || '').trim().toLowerCase();
      if (/accept all|alle|tout|todo|tümünü|全部|все|الكل/.test(txt)) Object.keys(choice).forEach(function (k) { choice[k] = true; });
      if (/reject|ablehnen|refuser|rechazar|reddet|拒绝|отклонить|رفض/.test(txt)) Object.keys(choice).forEach(function (k) { if (k !== 'consent-necessary') choice[k] = false; });
      try { localStorage.setItem(CK, JSON.stringify({ at: Date.now(), choice: choice })); } catch (e2) {}
      box.remove();
    });
  }

  // ---- forms: sent to our /api/leads, showing the website's own messages
  function formKind(f) {
    if (f.querySelector('input[name="email"]') && f.querySelector('input[name="phone"]')) return 'lead';
    if (f.querySelector('input[name="phone"]') && f.querySelector('input[name="company"]')) return 'about';
    return 'banner';
  }
  function fieldVal(f, sel) { var i = f.querySelector(sel); return i ? (i.value || '').trim() : ''; }
  function setErr(f, input, msg) {
    if (!input) return;
    var wrap = input.closest('div') || input.parentElement;
    var p = wrap.querySelector('[data-bl-err]');
    if (!msg) { if (p) p.remove(); input.removeAttribute('aria-invalid'); return; }
    if (!p) { p = d.createElement('p'); p.setAttribute('data-bl-err', ''); p.setAttribute('role', 'alert'); p.className = 'mt-1 text-12 font-bold text-primary'; wrap.appendChild(p); }
    p.textContent = msg; input.setAttribute('aria-invalid', 'true');
  }
  function submitForm(f, e) {
    e.preventDefault();
    if (f.getAttribute('data-bl-busy')) return;
    var kind = formKind(f);
    var inputs = f.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]), textarea');
    var nameI = f.querySelector('input[name="name"]') || inputs[0];
    var phoneI = f.querySelector('input[name="phone"]') || inputs[1];
    var emailI = f.querySelector('input[name="email"]');
    var svc = f.querySelector('input[name="service"], select[name="service"]');
    var agree = f.querySelector('input[type="checkbox"]:not([name^="consent-"])');
    var honey = fieldVal(f, 'input[name="company"]') || fieldVal(f, 'input[name="website"]'); // hidden field: only robots fill it
    var name = nameI ? nameI.value.trim() : '', phone = phoneI ? phoneI.value.trim() : '', email = emailI ? emailI.value.trim() : '';
    var bad = false;
    ui().then(function () {
      var V = kind === 'lead' ? 'leadForm.validation.' : 'consultationBanner.validation.';
      setErr(f, nameI, name.length < 2 ? (bad = true, t(V + 'name', 'Please enter your name')) : '');
      setErr(f, phoneI, phone.replace(/\D/g, '').length < 7 ? (bad = true, t(kind === 'lead' ? V + 'contact' : V + 'phone', 'Please enter a valid phone number.')) : '');
      if (emailI) setErr(f, emailI, email && !/^\S+@\S+\.\S+$/.test(email) ? (bad = true, t('leadForm.validation.invalidContact', 'Invalid phone or email')) : '');
      if (agree) setErr(f, agree, !agree.checked ? (bad = true, t(kind === 'lead' ? 'leadForm.validation.consent' : 'consultationBanner.validation.agree', 'Please accept to continue.')) : '');
      if (bad) return;
      if (honey && kind !== 'lead') { done(f, kind, true); return; }
      var btn = f.querySelector('button[type="submit"]') || f.querySelector('button:not([type="button"])');
      var label = btn ? btn.innerHTML : '';
      f.setAttribute('data-bl-busy', '1');
      if (btn) { btn.disabled = true; btn.textContent = t(kind === 'lead' ? 'leadForm.sending' : 'consultationBanner.form.sending', 'Sending...'); }
      var formId = kind === 'lead' ? 'consultation-cta' : 'about-page-banner';
      fetch('/api/leads', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name, contact: phone, service: svc ? svc.value || undefined : undefined, message: email ? 'Email: ' + email : undefined, consent: true, company: honey, pageUrl: location.href, formId: formId, locale: lang })
      }).then(function (r) { return r.ok ? r.json().catch(function () { return {}; }) : Promise.reject(r.status); })
        .then(function () { done(f, kind, true); }, function () { done(f, kind, false); if (btn) { btn.disabled = false; btn.innerHTML = label; } })
        .then(function () { f.removeAttribute('data-bl-busy'); });
    });
  }
  function done(f, kind, ok) {
    var key = Object.keys(parts).filter(function (k) { return k.indexOf('form:') === 0 && /:(sent|failed)$/.test(k); });
    // the website's own "sent" / "failed" look, when it was captured
    var pg = rest || '/';
    var want = key.filter(function (k) { return k.endsWith(ok ? ':sent' : ':failed') && (k.indexOf('form:' + pg + ':') === 0); })[0] || key.filter(function (k) { return k.endsWith(ok ? ':sent' : ':failed'); })[0];
    var wrap = f.parentElement && f.parentElement.parentElement || f.parentElement;
    if (want && kind === 'lead' && ok) { var n = el(parts[want]); if (n) { wrap.replaceWith(n); watch(n); bindAgain(n); return; } }
    var msgBox = f.querySelector('[data-bl-msg]');
    if (!msgBox) { msgBox = d.createElement('div'); msgBox.setAttribute('data-bl-msg', ''); msgBox.setAttribute('role', 'status'); f.appendChild(msgBox); }
    if (ok) {
      var title = kind === 'lead' ? t('leadForm.success.title', 'Thank you for reaching out!') : t('consultationBanner.success.title', 'Thank you');
      var text = kind === 'lead' ? t('leadForm.success.message', '') : t('consultationBanner.success.message', 'Your request has been received.');
      msgBox.className = 'mt-4 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-14';
      msgBox.innerHTML = '';
      var b = d.createElement('p'); b.className = 'font-display text-16 font-bold text-ink'; b.textContent = title;
      var p = d.createElement('p'); p.className = 'mt-1 text-muted'; p.textContent = text;
      msgBox.appendChild(b); msgBox.appendChild(p);
      f.reset && f.reset();
      var btn = f.querySelector('button[type="submit"]'); if (btn) btn.disabled = true;
    } else {
      msgBox.className = 'mt-4 rounded-2xl border border-primary/30 bg-primary/5 p-4 text-14 font-bold text-primary';
      msgBox.textContent = kind === 'lead' ? t('leadForm.errors.submission', 'Submission failed. Please reach out via WhatsApp.') : t('consultationBanner.form.error', 'Something went wrong. Please try again or contact us on WhatsApp.');
    }
  }
  function bindAgain(root) { root.querySelectorAll && root.querySelectorAll('form').forEach(function (f) { f.setAttribute('novalidate', ''); }); }

  // ---- one listener for the whole page
  d.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (open && !open.el.contains(e.target) && (!b || b !== open.btn)) {
      // a click outside the open menu closes it (a link inside it opens its page)
      closeOpen();
    }
    if (!b) return;
    if (b.closest('#mobile-nav') && !b.getAttribute('aria-controls')) { if (mobilePress(b)) e.preventDefault(); return; }
    var ctl = b.getAttribute('aria-controls') || '';
    if (b.getAttribute('aria-haspopup') === 'listbox' && b.closest('[role="group"]')) { e.preventDefault(); langList(b); return; }
    if (/-a-\d+$/.test(ctl)) { e.preventDefault(); faq(b); return; }
    if (ctl && (ctl === 'mobile-nav' || /^_R_[a-z0-9]+_$/i.test(ctl))) { e.preventDefault(); toggleCtl(b); return; }
    var al = (b.getAttribute('aria-label') || '').toLowerCase();
    if (!ctl && !b.getAttribute('aria-haspopup') && !b.closest('form') && b.type !== 'submit' && b.closest('section') && !b.closest('[role="dialog"]')) { sectionPress(b); return; }
    if (b.classList.contains('fixed') && /calculator|калькулятор|حاسب|rechner|calculadora|calculatrice|hesap|计算/.test(al)) { e.preventDefault(); dialog('calc', b); return; }
  });
  d.addEventListener('submit', function (e) { var f = e.target; if (f && f.tagName === 'FORM' && !f.closest('[data-vs-own]')) submitForm(f, e); }, true);
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeOpen(); });
  // the header's look when the page scrolls is kept by the website's CSS; menus close on page scroll like before
  window.addEventListener('resize', function () { if (open && open.btn.getAttribute('aria-controls') === 'mobile-nav' && innerWidth >= 1536) closeOpen(); });

  function start() {
    learnFaq();
    watch(d);
    cookie();
    // the parts are fetched while the visitor reads, so menus open at once
    if ('requestIdleCallback' in window) requestIdleCallback(ui); else setTimeout(ui, 1200);
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
})();

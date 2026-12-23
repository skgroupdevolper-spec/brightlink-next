/* brightlink.ae pages: menus, mobile menu, language list, FAQ, popups, cookie notice, forms and the
   on-scroll animations, the same as the website's own (the parts come from /<lang>/_bl-ui). */
(function () {
  'use strict';
  var d = document, html = d.documentElement;
  var VER = ((d.currentScript && d.currentScript.src || '').match(/[?&]v=(\d+)/) || [])[1] || '1';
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
    es.forEach(function (x) { if (x.isIntersecting || x.boundingClientRect.top < 0) { reveal(x.target); io.unobserve(x.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 }) : null;
  // sections with class "reveal" and the footer fade in once they get the class "is-visible" (as on brightlink.ae)
  var VIS = '.reveal:not(.is-visible), footer.footer-glow-band:not(.is-visible)';
  function show(e) { e.classList.add('is-visible'); }
  var vio = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (x) { if (x.isIntersecting || x.boundingClientRect.top < 0) { show(x.target); vio.unobserve(x.target); } });
  }, { rootMargin: '0px 0px -5% 0px', threshold: 0.01 }) : null;
  // animated rows written in with style="opacity:0" (class cx-anim): faded in one after the other
  var CX = '.cx-anim[style*="opacity:0"], .cx-anim[style*="opacity: 0"]';
  function cxShow(e) {
    var sib = e.parentElement ? [].indexOf.call(e.parentElement.querySelectorAll(':scope > .cx-anim'), e) : 0;
    e.style.transition = 'opacity .6s ease, transform .6s ease';
    e.style.transitionDelay = Math.max(0, sib) * 0.08 + 's';
    e.style.opacity = '1';
  }
  var cio = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (x) { if (x.isIntersecting || x.boundingClientRect.top < 0) { cxShow(x.target); cio.unobserve(x.target); } });
  }, { threshold: 0.01 }) : null;
  function watch(root) {
    (root || d).querySelectorAll('[class*="opacity-0"]').forEach(function (e) { if (isReveal(e)) io ? io.observe(e) : reveal(e); });
    (root || d).querySelectorAll(VIS).forEach(function (e) { vio ? vio.observe(e) : show(e); });
    (root || d).querySelectorAll(CX).forEach(function (e) { cio ? cio.observe(e) : cxShow(e); });
  }
  // after scrolling stops: everything on or above the screen is shown, even when a fast scroll skipped it
  var settle = null;
  addEventListener('scroll', function () {
    clearTimeout(settle);
    settle = setTimeout(function () {
      var h = innerHeight;
      d.querySelectorAll('[class*="opacity-0"]').forEach(function (e) { if (isReveal(e) && e.getBoundingClientRect().top < h) { reveal(e); if (io) io.unobserve(e); } });
      d.querySelectorAll(VIS).forEach(function (e) { if (e.getBoundingClientRect().top < h) { show(e); if (vio) vio.unobserve(e); } });
      d.querySelectorAll(CX).forEach(function (e) { if (e.getBoundingClientRect().top < h) { cxShow(e); if (cio) cio.unobserve(e); } });
    }, 150);
  }, { passive: true });
  // a choice that carries its own amount ("Newborn from AED 1,060"): the big amount shows exactly that
  function exactFee(n) {
    [].forEach.call(n.querySelectorAll('[role="radiogroup"]'), function (g) {
      var on = g.querySelector('[role="radio"][aria-checked="true"]');
      var nums = on && on.textContent.match(/\d[\d,.\s\u00a0]*\d/g);
      var sec = g.closest('section');
      var fee = sec && sec.querySelector('p.tabular-nums');
      var tn = fee && [].filter.call(fee.childNodes, function (x) { return x.nodeType === 3 && /\d/.test(x.textContent); })[0];
      if (tn && nums && !on.classList.contains('rounded-xl')) tn.textContent = tn.textContent.replace(/\d[\d,.\s\u00a0]*\d|\d/, nums[nums.length - 1].trim());
    });
  }
  function showAll(n) { n.querySelectorAll(VIS).forEach(show); n.querySelectorAll(CX).forEach(cxShow); exactFee(n.closest ? (n.closest('section') || n) : n); setTimeout(timelines, 0); }

  // ---- open / close
  var open = null; // { btn, el, close }
  var finePointer = !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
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
  var secOrig = {};
  function norm(x) { return (x || '').split(/\s+/).join(' ').trim().slice(0, 60); }
  function sectionPress(b) {
    var sec = b.closest('section');
    if (!sec) return false;
    var si = [].indexOf.call(d.querySelectorAll('section'), sec);
    var label = norm(b.innerText || b.getAttribute('aria-label'));
    var key = 'sec:' + si + ':' + label;
    if (secOrig[si] === undefined) secOrig[si] = sec.outerHTML;
    // an open question pressed again closes (the section as the page first showed it, or just its answer hidden)
    if (b.getAttribute('aria-expanded') === 'true') {
      var o = el(secOrig[si]);
      var same = o && [].filter.call(o.querySelectorAll('button[aria-expanded]'), function (x) { return norm(x.innerText) === label; })[0];
      if (same && same.getAttribute('aria-expanded') !== 'true') {
        var y0 = window.scrollY;
        sec.replaceWith(o);
        showAll(o);
        window.scrollTo(0, y0);
      } else {
        b.setAttribute('aria-expanded', 'false');
        [].forEach.call(b.parentElement.children, function (x) { if (x !== b) x.hidden = true; });
        var pth = b.querySelector('svg path[d="M6 15l6-6 6 6"]');
        if (pth) pth.setAttribute('d', 'M6 9l6 6 6-6');
      }
      return true;
    }
    pageUi().then(function () {
      var h = pageParts[key];
      if (!h) return;
      var n = el(h);
      var y = window.scrollY;
      sec.replaceWith(n);
      n.querySelectorAll('[class*="opacity-0"]').forEach(function (e) { if (isReveal(e)) reveal(e); }); showAll(n);
      window.scrollTo(0, y);
    });
    return true;
  }

  // ---- tab lists (FAQ categories, routes…): the area under the tabs as the website shows it for that tab
  function tabPress(b) {
    var tl = b.closest('[role="tablist"]');
    if (!tl) return false;
    var li = [].indexOf.call(d.querySelectorAll('[role="tablist"]'), tl);
    var txt = norm(b.innerText || b.getAttribute('aria-label'));
    pageUi().then(function () {
      // the tab, saved together with the tab selected in another list (route → its Conditions / Documents / Steps);
      // numbers at the end of a tab's name (counts) may differ
      var bare = function (x) { return String(x).replace(/\s*\d+$/, ''); };
      var ctxs = [].map.call(d.querySelectorAll('[role="tablist"] [role="tab"][aria-selected="true"]'), function (x) { return x === b || x.closest('[role="tablist"]') === tl ? '' : norm(x.innerText || ''); }).filter(Boolean);
      var keys = Object.keys(pageParts), key = null;
      [true, false].some(function (withCtx) {
        key = keys.filter(function (k) {
          var m = k.match(/^tab:(\d+):(\d+):([^|]*)(?:\|(.*))?$/);
          if (!m || +m[1] !== li || bare(m[3]) !== bare(txt)) return false;
          return withCtx ? !!m[4] && ctxs.indexOf(m[4]) >= 0 : !m[4];
        })[0];
        return !!key;
      });
      if (!key) { sectionPress(b); return; }
      var depth = +key.split(':')[2], a = tl;
      for (var k = 0; k < depth && a.parentElement; k++) a = a.parentElement;
      var n = el(pageParts[key]);
      if (!n) return;
      var y = window.scrollY;
      a.replaceWith(n);
      n.querySelectorAll('[class*="opacity-0"]').forEach(function (e) { if (isReveal(e)) reveal(e); }); showAll(n);
      learnFaq();
      window.scrollTo(0, y);
    });
    return true;
  }

  // ---- phone menu: Services, Business Setup and Golden Visa open their own list; "Back" returns
  // phone menu groups (Banking, Visas & PRO, Property…): open with the same links as the desktop Services menu
  function mobileGroup(b) {
    var box = b.parentElement, nav = b.closest('#mobile-nav');
    if (!nav || !box || b.getAttribute('aria-expanded') === null) return false;
    var label = norm(b.innerText).toLowerCase();
    var panel = b.nextElementSibling;
    var chev = b.querySelector(':scope > svg');
    var flip = function (on) { if (chev) chev.style.transform = on ? 'rotate(180deg)' : ''; };
    if (b.getAttribute('aria-expanded') === 'true') {
      if (panel) panel.hidden = true;
      b.setAttribute('aria-expanded', 'false'); flip(false);
      return true;
    }
    if (!panel) {
      var links = null;
      Object.keys(parts).some(function (k) {
        if (k.indexOf('ctl:') !== 0) return false;
        var n = el('<div>' + parts[k] + '</div>');
        var h = n && [].filter.call(n.querySelectorAll('h2,h3'), function (x) { return norm(x.textContent).toLowerCase() === label; })[0];
        if (!h) return false;
        var col = h.parentElement.parentElement;
        links = [].map.call(col.querySelectorAll('a[href]'), function (a) { return { href: a.getAttribute('href'), text: norm(a.textContent) }; });
        return links.length > 0;
      });
      if (!links || !links.length) return false;
      var proto = nav.querySelector('div > button[aria-expanded] + div a[href]');
      var cls = proto ? proto.className : 'flex items-center justify-between border-b border-line-soft/50 px-4 py-3 text-14 text-ink/80 last:border-b-0 hover:bg-primary/5 hover:text-primary';
      var arrow = proto && proto.querySelector('svg') ? proto.querySelector('svg').outerHTML : '';
      panel = d.createElement('div');
      panel.className = 'border-t border-line-soft/50';
      links.forEach(function (l) {
        var a = d.createElement('a'); a.className = cls; a.href = l.href;
        var sp = d.createElement('span'); sp.textContent = l.text; a.appendChild(sp);
        if (arrow) a.insertAdjacentHTML('beforeend', arrow);
        panel.appendChild(a);
      });
      box.appendChild(panel);
    }
    // one group open at a time
    [].forEach.call(nav.querySelectorAll('button[aria-expanded="true"]'), function (o) {
      if (o === b || !o.nextElementSibling) return;
      o.nextElementSibling.hidden = true; o.setAttribute('aria-expanded', 'false');
      var c = o.querySelector(':scope > svg'); if (c) c.style.transform = '';
    });
    panel.hidden = false;
    b.setAttribute('aria-expanded', 'true'); flip(true);
    return true;
  }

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
  // questions whose answer sits right after them and opens by height (Business Setup licence types and similar):
  // one open at a time; the button's open look is copied from the one the page shows open
  function hPanel(x) {
    var c = x.getAttribute('aria-controls'), p = c ? d.getElementById(c) : x.nextElementSibling;
    return p && /grid-rows-\[(0|1)fr\]/.test(p.className) ? p : null;
  }
  // the classes that differ between an open and a closed element and all its inner elements (same structure)
  function lookDiff(o, s) {
    var oe = [o].concat([].slice.call(o.querySelectorAll('*'))), se = [s].concat([].slice.call(s.querySelectorAll('*')));
    if (oe.length !== se.length) oe = [o], se = [s];
    return oe.map(function (x, i) {
      var oc = [].slice.call(x.classList), sc = [].slice.call(se[i].classList);
      return { on: oc.filter(function (c) { return sc.indexOf(c) < 0; }), off: sc.filter(function (c) { return oc.indexOf(c) < 0; }) };
    });
  }
  function applyLook(el, look, on) {
    if (!look) return;
    var es = [el].concat([].slice.call(el.querySelectorAll('*')));
    if (es.length !== look.length) es = [el];
    es.forEach(function (x, i) {
      var l = look[i]; if (!l) return;
      l.on.forEach(function (c) { x.classList.toggle(c, on); }); l.off.forEach(function (c) { x.classList.toggle(c, !on); });
    });
  }
  function heightToggle(b) {
    var p = hPanel(b);
    if (!p) return false;
    // the card holding the button and its panel (when they sit together)
    var cardOf = function (x) { var pp = hPanel(x); return pp && pp.parentElement && pp.parentElement.contains(x) ? pp.parentElement : null; };
    var card = cardOf(b);
    // the nearest box holding more than one such question (one open at a time inside it)
    var list = function (g) { return [].filter.call(g.querySelectorAll('button[aria-expanded]'), function (x) { return !!hPanel(x); }); };
    var group = (card || b.parentElement).parentElement || d.body;
    for (var up = 0; up < 4 && list(group).length < 2 && group.parentElement && group.tagName !== 'SECTION'; up++) group = group.parentElement;
    var all = list(group);
    var openOne = all.filter(function (x) { return x.getAttribute('aria-expanded') === 'true'; })[0], shut = all.filter(function (x) { return x.getAttribute('aria-expanded') !== 'true'; })[0];
    if (!group.__blLook && openOne && shut) {
      var oc = cardOf(openOne), sc = cardOf(shut);
      group.__blLook = { btn: lookDiff(openOne, shut), card: oc && sc ? [lookDiff(oc, sc)[0]] : null };
    }
    var look = group.__blLook || {};
    var set = function (x, on) {
      x.setAttribute('aria-expanded', on ? 'true' : 'false');
      var n = hPanel(x); n.classList.toggle('grid-rows-[1fr]', on); n.classList.toggle('grid-rows-[0fr]', !on);
      if (look.btn) applyLook(x, look.btn, on);
      else { var ic = x.querySelector('span.transition-transform'); if (ic) ic.classList.toggle('rotate-180', on); }
      var c = cardOf(x); if (c && look.card) applyLook(c, look.card, on);
    };
    var on = b.getAttribute('aria-expanded') !== 'true';
    if (on) all.forEach(function (x) { if (x !== b && x.getAttribute('aria-expanded') === 'true') set(x, false); });
    set(b, on);
    return true;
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

  // ---- forms: sent to our /api/leads; missing fields, "sending", "sent" and "failed" look as on the website
  function sig(f) { return (f.getAttribute('class') || '') + '|' + f.querySelectorAll('input:not([type="hidden"]),select,textarea').length; }
  function fields(f) { return [].slice.call(f.querySelectorAll('input:not([type="hidden"]),select,textarea')); }
  function tpl(f, st) { var h = parts['form:' + sig(f) + ':' + st]; if (!h) return null; var n = el(h); return n ? { sec: n, form: n.tagName === 'FORM' ? n : n.querySelector('form') } : null; }
  function kindOf(f) {
    var dial = [].some.call(f.querySelectorAll('select'), function (s) { return s.options.length && /^\+\d/.test((s.options[0].textContent || '').trim().split(/\s+/).pop()); });
    if (dial || f.querySelector('select option[value="01"]')) return 'guidance';
    if (f.querySelector('input[type="email"]') && f.querySelector('select[name="service"]')) return 'cta';
    return 'banner';
  }
  var RULES = {
    guidance: { id: 'home-personal-guidance', ns: 'guidance.validation.', phone: 6, emailRequired: true, err: 'mt-1 text-13 text-red-300' },
    cta: { id: 'consultation-cta', ns: 'consultationCta.form.', phone: 7, emailRequired: false, service: true, err: 'mt-1 px-1 text-12 text-red-600' },
    banner: { id: 'about-page-banner', ns: 'consultationBanner.validation.', phone: 7, emailRequired: false, err: 'mt-1.5 text-[13px] text-red-300' }
  };
  function pick(f) {
    var fs = fields(f);
    var by = function (fn) { return fs.filter(fn)[0] || null; };
    var dial = by(function (x) { return x.tagName === 'SELECT' && x.options.length && /^\+\d/.test((x.value || '')); });
    return {
      name: by(function (x) { return x.name === 'name' || x.getAttribute('autocomplete') === 'name'; }) || by(function (x) { return x.tagName === 'INPUT' && (x.type === 'text' || !x.getAttribute('type')) && x.name !== 'company'; }),
      phone: by(function (x) { return x.type === 'tel' || x.name === 'phone'; }),
      email: by(function (x) { return x.type === 'email' || x.name === 'email'; }),
      dial: dial,
      service: by(function (x) { return x.tagName === 'SELECT' && x !== dial; }),
      details: by(function (x) { return x.tagName === 'TEXTAREA'; }),
      agree: by(function (x) { return x.type === 'checkbox' && !/offer|news|marketing/i.test((x.closest('label') || {}).textContent || ''); }),
      honey: by(function (x) { return x.name === 'company' || x.name === 'website'; })
    };
  }
  // where the website puts the message of a field: learned from its "missing fields" look, else under the field
  function errSpot(f, field, t, rule) {
    if (t && t.form) {
      var tf = fields(t.form)[fields(f).indexOf(field)];
      if (tf) {
        var all = [].slice.call(t.form.querySelectorAll('p'));
        var mine = all.filter(function (p) { return /text-red/.test(p.className) && (tf.compareDocumentPosition(p) & 4); })[0];
        var nextField = fields(t.form)[fields(f).indexOf(field) + 1];
        if (mine && (!nextField || (mine.compareDocumentPosition(nextField) & 4))) {
          var up = 0, a = tf;
          while (a && a.parentElement !== mine.parentElement) { a = a.parentElement; up++; }
          if (a) { var b = field; for (var k = 0; k < up && b.parentElement; k++) b = b.parentElement; return { after: b, cls: mine.className, id: mine.id }; }
        }
      }
    }
    var w = field.type === 'checkbox' ? (field.closest('label') || field) : (field.parentElement && field.parentElement.parentElement && field.parentElement.parentElement !== f ? field.parentElement.parentElement : field.parentElement);
    return { inside: w, cls: rule.err };
  }
  function showErr(f, field, msg, t, rule) {
    field.setAttribute('aria-invalid', 'true');
    var s = errSpot(f, field, t, rule), p = d.createElement('p');
    p.className = s.cls; p.setAttribute('data-bl-err', ''); p.textContent = msg;
    if (s.id) { p.id = s.id; field.setAttribute('aria-describedby', s.id); }
    if (s.after) s.after.insertAdjacentElement('afterend', p); else if (field.type === 'checkbox') s.inside.insertAdjacentElement('afterend', p); else s.inside.appendChild(p);
  }
  function clearErr(f) {
    f.querySelectorAll('[data-bl-err]').forEach(function (p) { p.remove(); });
    fields(f).forEach(function (x) { if (x.getAttribute('aria-invalid') === 'true') x.setAttribute('aria-invalid', 'false'); });
  }
  function personal(n, name) {
    var first = (name.split(/\s+/)[0] || name);
    var w = d.createTreeWalker(n, NodeFilter.SHOW_TEXT), x;
    while ((x = w.nextNode())) x.nodeValue = x.nodeValue.replace(/\bTest Client\b/g, name).replace(/\bTest\b/g, first);
  }
  function submitForm(f, e) {
    e.preventDefault();
    if (f.getAttribute('data-bl-busy')) return;
    ui().then(function () {
      var kind = kindOf(f), rule = RULES[kind], x = pick(f), V = rule.ns;
      var name = x.name ? x.name.value.trim() : '', phone = x.phone ? x.phone.value.trim() : '', email = x.email ? x.email.value.trim() : '';
      var miss = tpl(f, 'missing');
      clearErr(f);
      var bad = [];
      if (x.name && name.length < 2) bad.push([x.name, t(V + (kind === 'cta' ? 'nameError' : 'name'), 'Please enter your name')]);
      if (x.email && ((rule.emailRequired || email) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) bad.push([x.email, t(V + (kind === 'cta' ? 'emailError' : 'email'), 'Please enter a valid email address.')]);
      if (x.phone && phone.replace(/\D/g, '').length < rule.phone) bad.push([x.phone, t(V + (kind === 'cta' ? 'phoneError' : 'phone'), 'Please enter a valid phone number.')]);
      if (rule.service && x.service && !x.service.value) bad.push([x.service, t(V + 'serviceError', 'Please choose a service')]);
      if (kind !== 'cta' && x.agree && !x.agree.checked) bad.push([x.agree, t(V + 'agree', 'Please accept to continue.')]);
      bad.forEach(function (b) { showErr(f, b[0], b[1], miss, rule); });
      if (bad.length) { bad[0][0].focus && bad[0][0].focus(); return; }
      var honey = x.honey ? x.honey.value.trim() : '';
      var sec = f.closest('section') || f.parentElement;
      var sent = function () {
        var s = tpl(f, 'sent');
        if (s && s.sec) { personal(s.sec, name); sec.replaceWith(s.sec); s.sec.querySelectorAll('[class*="opacity-0"]').forEach(function (e) { if (isReveal(e)) reveal(e); }); showAll(s.sec); return; }
        var m = d.createElement('p'); m.setAttribute('role', 'status'); m.className = 'mt-3 text-center text-14 font-bold'; m.textContent = t('leadForm.success.title', 'Thank you!'); f.appendChild(m); f.reset();
      };
      if (honey && kind !== 'cta') { sent(); return; }
      var btn = f.querySelector('button[type="submit"]') || f.querySelector('button:not([type="button"])');
      var label = btn ? btn.innerHTML : '';
      var sending = tpl(f, 'sending'), sb = sending && sending.form && (sending.form.querySelector('button[type="submit"]') || sending.form.querySelector('button:not([type="button"])'));
      f.setAttribute('data-bl-busy', '1');
      if (btn) { btn.disabled = true; if (sb && sb.innerHTML !== label) btn.innerHTML = sb.innerHTML; }
      var svc = x.service && x.service.value ? (x.service.options[x.service.selectedIndex] || {}).text : undefined;
      var details = x.details && x.details.value.trim();
      var contact = (x.dial ? x.dial.value + ' ' : '') + phone;
      fetch('/api/leads', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name, contact: contact, service: svc, message: email ? 'Email: ' + email + (details ? '\nDetails: ' + details : '') : (details || undefined), consent: true, company: honey, pageUrl: location.href, formId: rule.id, locale: lang })
      }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.ok === false) throw 0; }); })
        .then(sent, function () {
          f.removeAttribute('data-bl-busy');
          if (btn) { btn.disabled = false; btn.innerHTML = label; }
          var fl = tpl(f, 'failed'), al = fl && fl.form && (fl.form.querySelector('[role="alert"]') || [].slice.call(fl.form.querySelectorAll('p')).filter(function (p) { return /text-red/.test(p.className); }).pop());
          var p = d.createElement('p'); p.setAttribute('data-bl-err', ''); p.setAttribute('role', 'alert');
          p.className = al ? al.className : 'mt-3 text-center text-14 text-red-600';
          p.textContent = al ? al.textContent : t('leadForm.errors.submission', 'Submission failed. Please reach out via WhatsApp.');
          if (btn) (btn.closest('div') && btn.closest('div') !== f ? btn.closest('div') : btn).insertAdjacentElement('afterend', p); else f.appendChild(p);
        });
    });
  }
  // a form whose button waits for the consent box (as on the website)
  d.addEventListener('change', function (e) {
    var c = e.target;
    if (!c || c.type !== 'checkbox') return;
    var f = c.closest('form');
    if (!f) return;
    // the website's own ticked look of the box (learned from its "sending" look, where the box is ticked)
    var lab = c.closest('label'), box = lab && lab.querySelector('span[aria-hidden="true"]');
    if (box) ui().then(function () {
      var tt = tpl(f, 'sending'), tc = tt && tt.form && fields(tt.form)[fields(f).indexOf(c)];
      var tbox = tc && tc.closest('label') && tc.closest('label').querySelector('span[aria-hidden="true"]');
      if (!tbox) return;
      if (!box.hasAttribute('data-bl-off')) { box.setAttribute('data-bl-off', box.className); var sv = box.querySelector('svg'); if (sv) sv.setAttribute('data-bl-off', sv.getAttribute('class') || ''); }
      box.className = c.checked ? tbox.className : box.getAttribute('data-bl-off');
      var s1 = box.querySelector('svg'), s2 = tbox.querySelector('svg');
      if (s1 && s2) s1.setAttribute('class', c.checked ? (s2.getAttribute('class') || '') : s1.getAttribute('data-bl-off'));
    });
    var b = f.querySelector('button[type="submit"]');
    if (b && (b.hasAttribute('data-bl-wait') || (b.disabled && !f.getAttribute('data-bl-busy')))) { b.setAttribute('data-bl-wait', ''); b.disabled = !c.checked; }
  });

  // ---- one listener for the whole page
  // a card that names a choice further down the page (Dubai Golden Visa: "Fixed deposit … Requirements"):
  // that choice is selected and the page moves to it, as on the website
  // select the choice named <name> further down the page and move there
  function goRoute(name, here) {
    var target = [].filter.call(d.querySelectorAll('button[aria-pressed], button[role="tab"]'), function (x) {
      return x.closest('section') !== here && x.textContent.trim().indexOf(name) === 0;
    })[0];
    if (!target) return false;
    if (target.getAttribute('aria-pressed') !== 'true' && target.getAttribute('aria-selected') !== 'true') target.click();
    setTimeout(function () {
      var t = d.querySelector('button[aria-pressed="true"], button[role="tab"][aria-selected="true"]');
      var sec = (target.isConnected ? target : t || target).closest('section') || target;
      var head = d.querySelector('header');
      var mt = parseFloat(getComputedStyle(sec).scrollMarginTop) || (head ? head.getBoundingClientRect().height : 0);
      scrollTo({ top: sec.getBoundingClientRect().top + scrollY - mt - 100, behavior: 'smooth' });
    }, 60);
    return true;
  }
  // "What do you have?" (Dubai Golden Visa): a choice is highlighted and the fee changes; "See requirements" opens it below
  var R_ON = 'border-transparent text-white shadow-md'.split(' '), R_OFF = 'border-line/70 text-ink hover:border-ink/30'.split(' ');
  function radioPick(b, onlyHere) {
    var grp = b.closest('[role="radiogroup"]');
    if (!grp || !b.classList.contains('rounded-xl')) return false;
    [].forEach.call(grp.querySelectorAll('[role="radio"]'), function (x) {
      var on = x === b;
      x.setAttribute('aria-checked', on ? 'true' : 'false');
      R_ON.forEach(function (c) { x.classList.toggle(c, on); });
      R_OFF.forEach(function (c) { x.classList.toggle(c, !on); });
      x.style.background = on ? 'var(--a)' : '';
    });
    var name = b.textContent.trim(), box = grp.parentElement;
    // the route cards ("Six ways to qualify"): the chosen one gets the coloured border and shadow
    [].forEach.call(d.querySelectorAll('button'), function (c) {
      var h3 = c.querySelector('h3');
      if (!h3 || !/rounded-3xl/.test(c.className)) return;
      var on = h3.textContent.trim() === name;
      c.classList.toggle('border-line/60', !on);
      c.classList.toggle('shadow-xl', on);
      c.style.borderColor = on ? 'var(--a)' : '';
    });
    // the same route is selected in "Steps for each route" below (the page does not move)
    var here = b.closest('section');
    var below = [].filter.call(d.querySelectorAll('button[aria-pressed], button[role="tab"]'), function (x) { return x.closest('section') !== here && x.textContent.trim().indexOf(name) === 0; })[0];
    if (!onlyHere && below && below.getAttribute('aria-pressed') !== 'true' && below.getAttribute('aria-selected') !== 'true') below.click();
    // the fee shown on this route's card further down ("From AED 4,175")
    var fee = box && box.querySelector('p.tabular-nums');
    var card = [].filter.call(d.querySelectorAll('button'), function (x) { var h = x.querySelector('h3'); return h && h.textContent.trim() === name; })[0];
    var m = card && card.textContent.match(/(\d[\d,.\s\u00a0\u202f]*\d)/g);
    if (fee && m) {
      var tn = [].filter.call(fee.childNodes, function (n) { return n.nodeType === 3 && /\d/.test(n.textContent); })[0];
      var target = m[m.length - 1].trim();
      if (tn) {
        var from = +tn.textContent.replace(/\D/g, '') || 0, to = +target.replace(/\D/g, ''), sep = (target.match(/[,.\s\u00a0\u202f](?=\d{3}$)/) || [','])[0], t0 = null;
        var f = function (v) { return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, sep); };
        var step = function (ts) { if (!t0) t0 = ts; var k = Math.min(1, (ts - t0) / 500); tn.textContent = f(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); };
        requestAnimationFrame(step);
      }
    }
    return true;
  }
  function seeRequirements(b) {
    var box = b.closest('.p-5');
    var grp = box && box.querySelector('[role="radiogroup"]');
    if (!grp || b.getAttribute('role')) return false;
    var on = grp.querySelector('[role="radio"][aria-checked="true"]');
    return on ? goRoute(on.textContent.trim(), b.closest('section')) : false;
  }
  function routeCard(b) {
    var h = b.querySelector('h3');
    if (!h || b.hasAttribute('aria-pressed') || b.getAttribute('role') === 'tab') return false;
    var name = h.textContent.trim(), here = b.closest('section');
    if (!name || !here) return false;
    var target = [].filter.call(d.querySelectorAll('button[aria-pressed], button[role="tab"]'), function (x) {
      return x !== b && x.closest('section') !== here && x.textContent.trim().indexOf(name) === 0;
    })[0];
    if (!target) return false;
    if (target.getAttribute('aria-pressed') !== 'true' && target.getAttribute('aria-selected') !== 'true') target.click();
    setTimeout(function () {
      var t = d.querySelector('button[aria-pressed="true"], button[aria-selected="true"]');
      var sec = (target.isConnected ? target : t || target).closest('section') || target;
      var head = d.querySelector('header');
      var y = sec.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(sec).scrollMarginTop) || (head ? head.getBoundingClientRect().height : 0)) - 100;
      scrollTo({ top: y, behavior: 'smooth' });
    }, 60);
    return true;
  }
  d.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (open && !open.el.contains(e.target) && (!b || b !== open.btn) && !(b && b.closest('.bl-dock'))) {
      // a click outside the open menu closes it (a link inside it opens its page)
      closeOpen();
    }
    if (!b) return;
    if (b.closest('#mobile-nav') && !b.getAttribute('aria-controls')) { if ((b.closest('#mobile-nav').getAttribute('data-bl-sub') && b.hasAttribute('aria-expanded') && mobileGroup(b)) || mobilePress(b)) e.preventDefault(); return; }
    var ctl = b.getAttribute('aria-controls') || '';
    if (b.getAttribute('aria-haspopup') === 'listbox' && b.closest('[role="group"]')) { e.preventDefault(); langList(b); return; }
    if (/-a-\d+$/.test(ctl)) { e.preventDefault(); faq(b); return; }
    if (b.hasAttribute('aria-expanded') && heightToggle(b)) { e.preventDefault(); return; }
    if (ctl && (ctl === 'mobile-nav' || /^_R_[a-z0-9]+_$/i.test(ctl))) {
      e.preventDefault();
      // with a mouse the menu is already open from hovering: a click keeps it open
      if (ctl !== 'mobile-nav' && open && open.btn === b && hoverOpened === b) { hoverOpened = null; return; }
      toggleCtl(b);
      return;
    }
    var al = (b.getAttribute('aria-label') || '').toLowerCase();
    if (b.getAttribute('role') === 'tab' && tabPress(b)) {
      e.preventDefault();
      // a route chosen below: "What do you have?" at the top shows the same route and its fee
      var rn = b.textContent.trim();
      var hero = [].filter.call(d.querySelectorAll('[role="radiogroup"] [role="radio"]'), function (r) { return r.textContent.trim() === rn && r.classList.contains('rounded-xl'); })[0];
      if (hero && hero.getAttribute('aria-checked') !== 'true') radioPick(hero, true);
      return;
    }
    if (b.getAttribute('role') === 'radio' && radioPick(b)) { e.preventDefault(); return; }
    if (seeRequirements(b)) { e.preventDefault(); return; }
    if (routeCard(b)) { e.preventDefault(); return; }
    if (!ctl && !b.getAttribute('aria-haspopup') && !b.closest('form') && b.type !== 'submit' && b.closest('section') && !b.closest('[role="dialog"]')) { sectionPress(b); return; }
    if (b === calcButton() || b.classList.contains('fixed') && /calculat|калькулятор|حاسب|rechner|calculadora|hesap|计算/.test(al)) { e.preventDefault(); dialog('calc', b); return; }
  });
  // desktop menus open when the mouse is over them (as on the website) and close when it leaves
  var hoverT = null;
  var hoverOpened = null;
  {
    // any mouse (also on touch-screen laptops); fingers keep tapping to open
    d.addEventListener('pointerover', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      // the whole menu item (its word and its arrow) opens the drop-down, not only the arrow
      var li = e.target.closest && e.target.closest('header nav li');
      var b = (e.target.closest && e.target.closest('header button[aria-controls^="_R_"]')) || (li && li.querySelector('button[aria-controls^="_R_"]'));
      var inOpen = open && open.btn.getAttribute('aria-controls') !== 'mobile-nav' && (open.el.contains(e.target) || open.btn.parentElement.contains(e.target));
      if (inOpen) { clearTimeout(hoverT); hoverT = null; }
      if (b && (!open || open.btn !== b)) { clearTimeout(hoverT); toggleCtl(b); hoverOpened = b; return; }
      if (!inOpen && open && open.btn.getAttribute('aria-controls') !== 'mobile-nav' && /^_R_/.test(open.btn.getAttribute('aria-controls') || '') && !hoverT) {
        hoverT = setTimeout(function () { hoverT = null; if (open && /^_R_/.test(open.btn.getAttribute('aria-controls') || '')) closeOpen(); }, 250);
      }
    });
  }
  d.addEventListener('submit', function (e) { var f = e.target; if (f && f.tagName === 'FORM' && !f.closest('[data-vs-own]')) submitForm(f, e); }, true);
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeOpen(); });
  // the header's look when the page scrolls is kept by the website's CSS; menus close on page scroll like before
  window.addEventListener('resize', function () { if (open && open.btn.getAttribute('aria-controls') === 'mobile-nav' && innerWidth >= 1536) closeOpen(); });

  // smaller desktops and tablets: the phone button and "Apply now" also next to the menu button
  function ctaCopy() {
    var cta = d.querySelector('header a.bl-apply');
    var menuBtn = d.querySelector('header button[aria-controls="mobile-nav"]');
    if (!cta || !menuBtn || d.querySelector('.bl-cta-copy')) return;
    var c = cta.parentElement.cloneNode(true);
    c.className = 'bl-cta-copy items-center gap-2';
    var a = c.querySelector('a.bl-apply');
    if (a) { a.classList.remove('px-6', 'py-3'); a.classList.add('px-5', 'py-2.5'); }
    menuBtn.parentElement.insertBefore(c, menuBtn.parentElement.firstChild);
  }
  // client pages live on the dashboard address (app.brightlink.ae): "Apply now", "My account" and other
  // /portal links point straight there (a test copy on *.1wp.site keeps them on its own address)
  function appBase() {
    var h = location.hostname.replace(/^www\./, '');
    if (/\.1wp\.site$|^localhost$|^127\.0\.0\.1$|^app\./.test(h)) return '';
    return 'https://app.' + h;
  }
  function appHref(href) {
    var b = appBase();
    if (!b || !/^\/portal(\/|$|\?)/.test(href || '')) return href;
    // "?w=1": browsers that saved the old permanent redirect of app.brightlink.ae (when it still pointed
    // to the website) would keep following it; the small extra makes the address new for them
    var u = b + (href.slice(7) || '/');
    return u + (u.indexOf('?') < 0 ? '?w=1' : '&w=1');
  }
  function appLinks(root) {
    if (!appBase()) return;
    [].forEach.call((root || d).querySelectorAll('a[href^="/portal"]'), function (a) { a.setAttribute('href', appHref(a.getAttribute('href'))); });
  }
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="/portal"]');
    if (!a || !appBase()) return;
    a.setAttribute('href', appHref(a.getAttribute('href')));
  }, true);
  // phones: the AI chat sits just above the calculator button (same side), smaller
  // the round fee-calculator button fixed in a bottom corner (any language)
  function calcButton() {
    return [].filter.call(d.querySelectorAll('button.fixed'), function (b) { return /\bbottom-6\b/.test(b.className) && /\b(left|right)-6\b/.test(b.className) && b.getAttribute('aria-label'); })[0] || null;
  }
  function chatAboveCalc() {
    var chat = d.getElementById('chatBtn'), panel = d.getElementById('chatPanel');
    var calc = calcButton();
    if (!chat) return;
    var place = function () {
      if (innerWidth > 639 || !calc) { chat.style.removeProperty('bottom'); chat.style.removeProperty('left'); chat.style.removeProperty('right'); return; }
      var r = calc.getBoundingClientRect();
      if (!r.height) return;
      var side = r.left + r.width / 2 < innerWidth / 2 ? 'left' : 'right';
      chat.style.setProperty('bottom', Math.round(innerHeight - r.top + 10) + 'px', 'important');
      chat.style.setProperty(side, Math.round(side === 'left' ? r.left + (r.width - 44) / 2 : innerWidth - r.right + (r.width - 44) / 2) + 'px', 'important');
      chat.style.setProperty(side === 'left' ? 'right' : 'left', 'auto', 'important');
      if (panel) panel.style.setProperty('bottom', Math.round(innerHeight - r.top + 64) + 'px', 'important');
    };
    place();
    addEventListener('resize', place);
    setTimeout(place, 1500);
  }
  // ---- Golden Visa page: "See which visa your property unlocks" slider
  var ON = '-translate-y-1.5 border-amber-400 shadow-2xl shadow-amber-500/15 ring-2 ring-amber-300/60'.split(' ');
  var OFF = 'border-line/60 opacity-90 shadow-sm hover:-translate-y-1 hover:opacity-100 hover:shadow-lg'.split(' ');
  function propertySlider() {
    d.querySelectorAll('input.gv-range[type="range"]').forEach(function (inp) {
      var box = inp.closest('.rounded-\\[28px\\]') || inp.parentElement.parentElement;
      var out = box && box.querySelector('[aria-live]');
      var fill = inp.previousElementSibling;
      var wrap = box && box.parentElement && box.parentElement.nextElementSibling;
      var cards = wrap ? [].slice.call(wrap.querySelectorAll('article')) : [];
      var badge = null;
      cards.forEach(function (a) { var b = a.querySelector('span.bg-emerald-500'); if (b) badge = b; });
      var first = out ? out.textContent : 'AED 0';
      var pre = (first.match(/^[^\d\u0660-\u0669]*/) || [''])[0];
      var post = (first.match(/\d[\d.,\s\u066C\u00A0]*\d?(.*)$/) || ['', ''])[1];
      var sep = /\d\.\d{3}/.test(first) ? '.' : /\d\s\d{3}/.test(first) ? '\u00A0' : ',';
      var vt = inp.getAttribute('aria-valuetext') || '';
      var labels = cards.map(function (a) { var l = a.querySelector('span.rounded-full'); return l ? l.textContent : ''; });
      function update() {
        var v = +inp.value, max = +inp.max || 1;
        if (fill) fill.style.width = (v / max * 100) + '%';
        var num = String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
        if (out) out.textContent = pre + num + post;
        var k = v >= 2000000 ? 0 : v >= 1000000 ? 1 : 2;
        cards.forEach(function (a, i) {
          var on = i === k;
          ON.forEach(function (c) { a.classList.toggle(c, on); });
          OFF.forEach(function (c) { a.classList.toggle(c, !on); });
          if (on && badge) { var img = a.querySelector('.relative'); if (img && badge.parentElement !== img) img.appendChild(badge); }
        });
        if (vt && labels[k]) inp.setAttribute('aria-valuetext', pre + num + post + ' - ' + labels[k]);
      }
      inp.addEventListener('input', update);
      inp.addEventListener('change', update);
    });
  }
  // ---- document checklists (Golden Visa, family visa, services) and the newsletter tick box
  var START = {"en": {"Send my list to Brightlink": "Start my application", "Send my list": "Start my application"}, "ar": {"أرسل قائمتي إلى Brightlink": "ابدأ طلبي", "أرسل قائمتي": "ابدأ طلبي"}, "ru": {"Отправить мой список в Brightlink": "Начать оформление", "Отправить мой список": "Начать оформление"}, "de": {"Meine Liste an Brightlink senden": "Meinen Antrag starten", "Meine Liste senden": "Meinen Antrag starten"}, "es": {"Enviar mi lista a Brightlink": "Iniciar mi solicitud", "Enviar mi lista": "Iniciar mi solicitud"}, "fr": {"Envoyer ma liste à Brightlink": "Démarrer ma demande", "Envoyer ma liste": "Démarrer ma demande"}, "tr": {"Listemi Brightlink'e gönder": "Başvurumu başlat", "Listemi gönder": "Başvurumu başlat"}, "zh": {"将我的清单发送给 Brightlink": "开始我的申请", "发送我的清单": "开始我的申请"}};
  var BOX_ON = 'border-color: var(--a); color: rgb(255, 255, 255); background: var(--a);';
  function waText(a) { try { return decodeURIComponent((a.getAttribute('href').split('text=')[1] || '').split('&')[0]); } catch (e) { return ''; } }
  function tickBox(inp) {
    var lab = inp.closest('label');
    if (!lab) return;
    var box = inp.nextElementSibling;
    if (!box) return;
    var on = inp.checked;
    // newsletter (white text on dark): the box turns red and its tick appears
    if (box.classList.contains('border-white/40') || box.classList.contains('border-primary')) {
      box.classList.toggle('border-white/40', !on);
      ['scale-105', 'border-primary', 'bg-primary'].forEach(function (c) { box.classList.toggle(c, on); });
      var tk = box.querySelector('svg');
      if (tk) { tk.classList.toggle('opacity-0', !on); tk.classList.toggle('opacity-100', on); }
      return;
    }
    if (!/border-color/.test(box.getAttribute('style') || '') && !box.hasAttribute('data-bl-off')) return;
    if (!box.hasAttribute('data-bl-off')) box.setAttribute('data-bl-off', box.getAttribute('style') || '');
    box.setAttribute('style', on ? BOX_ON : box.getAttribute('data-bl-off'));
    if (lab.classList.contains('border-line/60') || lab.classList.contains('border-transparent')) {
      lab.classList.toggle('border-line/60', !on); lab.classList.toggle('hover:border-ink/25', !on); lab.classList.toggle('border-transparent', on);
      lab.style.background = on ? 'var(--soft)' : '';
    }
    var title = [].filter.call(lab.querySelectorAll('span'), function (x) { return x !== box && !box.contains(x) && /text-ink/.test(x.className); })[0];
    if (title) {
      if (title.classList.contains('block')) title.classList.toggle('opacity-70', on);
      else { title.classList.toggle('text-ink', !on); title.classList.toggle('text-ink/70', on); }
    }
    checklistSummary(lab);
  }
  function titleOf(lab) {
    var box = lab.querySelector('input') && lab.querySelector('input').nextElementSibling;
    var t = [].filter.call(lab.querySelectorAll('span'), function (x) { return x !== box && !(box && box.contains(x)) && /text-ink/.test(x.className); })[0];
    return t ? t.textContent.trim() : '';
  }
  function checklistSummary(lab) {
    // the list and its summary box (count, bar, WhatsApp button) share the nearest container that has both
    var root = lab.parentElement, wa = null;
    for (var i = 0; i < 8 && root; i++, root = root.parentElement) { wa = root.querySelector('a[href*="wa.me"]'); if (wa) break; }
    if (!root) return;
    var labs = [].filter.call(root.querySelectorAll('label'), function (l) { var x = l.querySelector('input[type="checkbox"]'); return x && x.nextElementSibling && x.nextElementSibling.hasAttribute('data-bl-off') || (x && /border-color/.test((x.nextElementSibling && x.nextElementSibling.getAttribute('style')) || '')); });
    var total = labs.length, done = 0, left = [];
    labs.forEach(function (l) { if (l.querySelector('input').checked) done++; else left.push(titleOf(l)); });
    // count "0 / 6"
    [].forEach.call(root.querySelectorAll('.tabular-nums'), function (n) {
      var tn = n.firstChild;
      if (tn && tn.nodeType === 3 && /^\s*\d+\s*$/.test(tn.textContent) && /\/\s*\d+/.test(n.textContent)) tn.textContent = String(done);
    });
    // progress bar
    [].forEach.call(root.querySelectorAll('div[style*="width"]'), function (b) { if (/var\(--a2\)/.test(b.getAttribute('style') || '')) b.style.width = (total ? done / total * 100 : 0) + '%'; });
    if (!wa) return;
    if (!wa.hasAttribute('data-bl-text')) {
      wa.setAttribute('data-bl-text', waText(wa));
      var tn2 = [].filter.call(wa.childNodes, function (c) { return c.nodeType === 3 && c.textContent.trim(); })[0];
      if (tn2) wa.setAttribute('data-bl-label', tn2.textContent);
    }
    var orig = wa.getAttribute('data-bl-text'), names = labs.map(titleOf);
    var at = -1;
    names.forEach(function (n) { var k = n ? orig.indexOf(n) : -1; if (k >= 0 && (at < 0 || k < at)) at = k; });
    if (at < 0) return;
    var head = orig.slice(0, at), msg;
    if (left.length) msg = head + left.join(', ') + '.';
    else msg = head.replace(/\s*I still need help with:\s*$/, '').replace("I'm applying for", 'I have all the documents for').replace("I'm interested in:", 'I have all the documents for:').replace(/\.\s*$/, '') + ". What's next?";
    wa.setAttribute('href', wa.getAttribute('href').split('text=')[0] + 'text=' + encodeURIComponent(msg));
    var label = wa.getAttribute('data-bl-label');
    if (label) {
      var tn3 = [].filter.call(wa.childNodes, function (c) { return c.nodeType === 3 && c.textContent.trim(); })[0];
      var start = (START[lang] || START.en)[label.trim()];
      if (tn3 && start) tn3.textContent = left.length ? label : start;
    }
  }
  d.addEventListener('change', function (e) {
    var t = e.target;
    if (t && t.type === 'checkbox' && t.closest('label')) tickBox(t);
  });
  // ---- step timelines ("step by step"): while scrolling, passed steps get a tick, the line and the ring fill, "4/10"
  var STEP_ON = 'background: var(--a); border-color: var(--a); color: rgb(255, 255, 255);';
  var TICK = '<svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg>';
  var lines = [];
  function timelines() {
    lines = [];
    d.querySelectorAll('ol').forEach(function (ol) {
      var line = [].filter.call(ol.children, function (c) { return c.tagName === 'SPAN' && /transition-\[(height|width)\]/.test(c.className); })[0];
      if (!line) return;
      var across = /transition-\[width\]/.test(line.className);
      var items = [].filter.call(ol.children, function (c) { return c.tagName === 'LI'; }).map(function (li) {
        var c = [].filter.call(li.children, function (x) { return x.tagName === 'SPAN' && /rounded-full/.test(x.className); })[0];
        var card = [].filter.call(li.children, function (x) { return /rounded-2xl/.test(x.className); })[0];
        return c ? { c: c, card: card, off: c.getAttribute('style') || '', num: c.innerHTML, on: null } : null;
      }).filter(Boolean);
      var sec = ol.closest('section') || ol.parentElement;
      var ring = sec.querySelector('circle[class*="stroke-dasharray"]');
      var cnt = [].filter.call(sec.querySelectorAll('span.tabular-nums'), function (x) { return /^\s*\d+\s*\/\s*\d+\s*$/.test(x.textContent); })[0];
      lines.push({ ol: ol, line: line, items: items, ring: ring, cnt: cnt, across: across });
    });
    if (lines.length) stepScroll();
  }
  var stepQueued = false;
  function stepScroll() {
    if (stepQueued) return;
    stepQueued = true;
    requestAnimationFrame(function () {
      stepQueued = false;
      var mark = innerHeight * 0.6;
      lines.forEach(function (t) {
        if (!t.ol.isConnected) return;
        var r = t.ol.getBoundingClientRect();
        var p = Math.max(0, Math.min(1, (mark - r.top) / (r.height || 1)));
        if (t.across) t.line.style.width = (p * 80).toFixed(3) + '%';
        else t.line.style.height = 'calc((100% - 2rem) * ' + p.toFixed(4) + ')';
        if (t.ring) t.ring.setAttribute('stroke-dasharray', (p * 97.4).toFixed(2) + ' 97.4');
        var k = 0;
        var n = t.items.length;
        t.items.forEach(function (it, i) {
          // across the page (family visa "Day 0 … Later"): step i is reached at i/(n-1) of the way; it keeps its number
          var on = t.across ? (i === 0 || p >= i / Math.max(1, n - 1) - 1e-6) : it.c.getBoundingClientRect().top <= mark;
          if (on) k++;
          if (on === it.on) return;
          it.on = on;
          it.c.setAttribute('style', on ? STEP_ON : it.off);
          if (!t.across) it.c.innerHTML = on ? TICK : it.num;
          if (it.card) {
            it.card.classList.toggle('border-line/40', !on); it.card.classList.toggle('opacity-70', !on);
            it.card.classList.toggle('border-line/60', on); it.card.classList.toggle('shadow-md', on);
          }
        });
        if (t.cnt && t.cnt.firstChild && t.cnt.firstChild.nodeType === 3) t.cnt.firstChild.textContent = String(Math.max(1, k));
      });
    });
  }
  addEventListener('scroll', function () { if (lines.length) stepScroll(); }, { passive: true });
  addEventListener('resize', function () { if (lines.length) stepScroll(); });
  // ---- numbers that count up when they come into view (data-bl-count), like on the website
  function counters() {
    var els = d.querySelectorAll('[data-bl-count]');
    if (!els.length) return;
    var run = function (e) {
      var tn = null;
      for (var w = d.createTreeWalker(e, NodeFilter.SHOW_TEXT), n = w.nextNode(); n; n = w.nextNode()) if (/\d/.test(n.textContent)) { tn = n; break; }
      if (!tn) return;
      var full = tn.textContent, m = full.match(/\d[\d,.\s\u00a0\u202f]*\d|\d/);
      if (!m) return;
      var sep = (m[0].match(/[,.\s\u00a0\u202f](?=\d{3}(\D|$))/) || [''])[0];
      // a decimal number (4.9) keeps its decimals; otherwise separators are thousands (7,500)
      var dp = /^\d+\.\d{1,2}$/.test(m[0].trim()) ? m[0].trim().split('.')[1].length : 0;
      var target = dp ? parseFloat(m[0]) : +m[0].replace(/[^\d]/g, '');
      if (!target) return;
      if (dp) sep = '';
      var t0 = null, dur = 1600;
      var fmt = function (v) { return dp ? v.toFixed(dp) : String(v).replace(/\B(?=(\d{3})+(?!\d))/g, sep); };
      var step = function (ts) {
        if (!t0) t0 = ts;
        var k = Math.min(1, (ts - t0) / dur), ease = 1 - Math.pow(1 - k, 3);
        tn.textContent = full.slice(0, m.index) + fmt(dp ? target * ease : Math.round(target * ease)) + full.slice(m.index + m[0].length);
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    if (!('IntersectionObserver' in window)) return;
    var co = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { co.unobserve(x.target); run(x.target); } }); }, { threshold: 0.3 });
    els.forEach(function (e) { co.observe(e); });
  }
  // ---- office hours, live in Dubai time (Mon – Sat 9:00 AM – 6:00 PM, Sunday closed), as on the website:
  // the Contact page box (Open / Closing soon / Closed, countdown, next opening) and the "Open now" badges
  var HOURS_T = {"en": {"closed": "Closed", "closesIn": "Closes in", "closingSoon": "Closing soon", "open": "Open", "reopensIn": "Reopens in", "openTodayUntil": "Open today until {time}", "opensTodayAt": "Opens today at {time}", "opensTomorrowAt": "Opens tomorrow at {time}", "opensDayAt": "Opens {day} at {time}", "days": ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], "openNow": "Open now", "closedNow": "Closed now"}, "ar": {"closed": "مغلق", "closesIn": "يغلق خلال", "closingSoon": "سيغلق قريباً", "open": "مفتوح", "reopensIn": "يعاد فتحه خلال", "openTodayUntil": "مفتوح اليوم حتى {time}", "opensTodayAt": "يفتح اليوم في {time}", "opensTomorrowAt": "يفتح غدًا في {time}", "opensDayAt": "يفتح {day} في {time}", "days": ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"], "openNow": "مفتوح الآن", "closedNow": "مغلق الآن"}, "ru": {"closed": "Закрыто", "closesIn": "Закрывается через", "closingSoon": "Скоро закроется", "open": "Открыто", "reopensIn": "Откроется через", "openTodayUntil": "Открыто сегодня до {time}", "opensTodayAt": "Откроется сегодня в {time}", "opensTomorrowAt": "Откроется завтра в {time}", "opensDayAt": "Откроется {day} в {time}", "days": ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"], "openNow": "Сейчас открыто", "closedNow": "Сейчас закрыто"}, "de": {"closed": "Geschlossen", "closesIn": "Schließt in", "closingSoon": "Schließt bald", "open": "Geöffnet", "reopensIn": "Öffnet wieder in", "openTodayUntil": "Heute geöffnet bis {time}", "opensTodayAt": "Öffnet heute um {time}", "opensTomorrowAt": "Öffnet morgen um {time}", "opensDayAt": "Öffnet {day} um {time}", "days": ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"], "openNow": "Jetzt geöffnet", "closedNow": "Jetzt geschlossen"}, "es": {"closed": "Cerrado", "closesIn": "Cierra en", "closingSoon": "Cierra pronto", "open": "Abierto", "reopensIn": "Vuelve a abrir en", "openTodayUntil": "Abierto hoy hasta las {time}", "opensTodayAt": "Abre hoy a las {time}", "opensTomorrowAt": "Abre mañana a las {time}", "opensDayAt": "Abre el {day} a las {time}", "days": ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"], "openNow": "Abierto ahora", "closedNow": "Cerrado ahora"}, "fr": {"closed": "Fermé", "closesIn": "Ferme dans", "closingSoon": "Fermeture prochaine", "open": "Ouvert", "reopensIn": "Rouvre dans", "openTodayUntil": "Ouvert aujourd'hui jusqu'à {time}", "opensTodayAt": "Ouvre aujourd'hui à {time}", "opensTomorrowAt": "Ouvre demain à {time}", "opensDayAt": "Ouvre {day} à {time}", "days": ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"], "openNow": "Ouvert actuellement", "closedNow": "Fermé actuellement"}, "tr": {"closed": "Kapalı", "closesIn": "Kapanmasına", "closingSoon": "Yakında kapanıyor", "open": "Açık", "reopensIn": "Yeniden açılmasına", "openTodayUntil": "Bugün {time} saatine kadar açık", "opensTodayAt": "Bugün {time} saatinde açılıyor", "opensTomorrowAt": "Yarın {time} saatinde açılıyor", "opensDayAt": "{day} günü {time} saatinde açılıyor", "days": ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"], "openNow": "Şu anda açık", "closedNow": "Şu anda kapalı"}, "zh": {"closed": "关闭", "closesIn": "将在以下时间关闭", "closingSoon": "即将关闭", "open": "营业中", "reopensIn": "将在以下时间重新开放", "openTodayUntil": "今天营业至 {time}", "opensTodayAt": "今天 {time} 开门", "opensTomorrowAt": "明天 {time} 开门", "opensDayAt": "{day} {time} 开门", "days": ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"], "openNow": "目前营业", "closedNow": "目前关闭"}};
  var OPEN_S = 9 * 3600, CLOSE_S = 18 * 3600, OPEN_DAYS = [1, 2, 3, 4, 5, 6];
  var dubaiFmt = null;
  function dubaiNow() {
    try {
      dubaiFmt = dubaiFmt || new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Dubai', weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
      var parts = dubaiFmt.formatToParts(new Date()), g = function (t) { return parts.filter(function (x) { return x.type === t; })[0].value; };
      return { day: { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[g('weekday')], sec: 3600 * +g('hour') + 60 * +g('minute') + +g('second') };
    } catch (e) { var n = new Date(Date.now() + 4 * 3600e3); return { day: n.getUTCDay(), sec: n.getUTCHours() * 3600 + n.getUTCMinutes() * 60 + n.getUTCSeconds() }; }
  }
  function clock(x) { var h = Math.floor(x / 3600), m = Math.floor(x % 3600 / 60); return (h % 12 === 0 ? 12 : h % 12) + ':' + (m < 10 ? '0' : '') + m + ' ' + (h >= 12 ? 'PM' : 'AM'); }
  function officeState() {
    var n = dubaiNow(), isOpen = OPEN_DAYS.indexOf(n.day) >= 0;
    if (isOpen && n.sec >= OPEN_S && n.sec < CLOSE_S) { var r = CLOSE_S - n.sec; return { state: r <= 3600 ? 'closing' : 'open', remaining: r, day: n.day, sec: n.sec }; }
    if (isOpen && n.sec < OPEN_S) return { state: 'closed', remaining: OPEN_S - n.sec, day: n.day, sec: n.sec, today: true };
    for (var k = 1; k <= 7; k++) { var dd = (n.day + k) % 7; if (OPEN_DAYS.indexOf(dd) >= 0) return { state: 'closed', remaining: 86400 - n.sec + (k - 1) * 86400 + OPEN_S, day: n.day, sec: n.sec, next: dd, inDays: k }; }
    return { state: 'closed', remaining: 0, day: n.day, sec: n.sec };
  }
  var offBoxes = [], offBadges = [];
  function pad2(v, on) { return on && v < 10 ? '0' + v : String(v); }
  function officeTick() {
    var T = HOURS_T[lang] || HOURS_T.en, S = officeState(), open = S.state !== 'closed';
    offBoxes.forEach(function (b) {
      var cls = S.state === 'open' ? 'bg-emerald-50 text-emerald-700' : S.state === 'closing' ? 'bg-amber-50 text-amber-700' : 'bg-primary/10 text-primary';
      var dot = S.state === 'open' ? 'bg-emerald-500' : S.state === 'closing' ? 'bg-amber-500' : 'bg-primary';
      b.badge.className = b.badgeBase + ' ' + cls;
      b.dots.forEach(function (x, i) { x.className = b.dotBase[i] + ' ' + dot; });
      b.label.textContent = S.state === 'open' ? T.open : S.state === 'closing' ? T.closingSoon : T.closed;
      b.lead.textContent = (S.state === 'closed' ? T.reopensIn : T.closesIn) + ' ';
      var r = S.remaining, dd = Math.floor(r / 86400), hh = Math.floor(r % 86400 / 3600), mm = Math.floor(r % 3600 / 60), ss = r % 60;
      b.count.innerHTML = (dd > 0 ? '<span>' + dd + 'd </span>' : '') + (dd > 0 || hh > 0 ? '<span>' + pad2(hh, dd > 0) + 'h </span>' : '') + '<span>' + pad2(mm, dd > 0 || hh > 0) + 'm </span><span class="vo-anim inline-block" style="animation:vo-tick .4s ease-out both">' + pad2(ss, true) + 's</span>';
      var note = open ? T.openTodayUntil.replace('{time}', clock(CLOSE_S)) : S.today ? T.opensTodayAt.replace('{time}', clock(OPEN_S)) : S.inDays === 1 ? T.opensTomorrowAt.replace('{time}', clock(OPEN_S)) : S.next != null ? T.opensDayAt.replace('{day}', (T.days || HOURS_T.en.days)[S.next]).replace('{time}', clock(OPEN_S)) : '';
      if (b.note) b.note.textContent = note;
      // today's row in the opening-hours list
      if (b.rows.length === 2) { b.rows[0].classList.toggle('bg-ink/5', S.day !== 0); b.rows[1].classList.toggle('bg-ink/5', S.day === 0); }
    });
    offBadges.forEach(function (b) {
      b.el.className = b.base + ' ' + (open ? 'bg-green-400/15 text-green-300' : 'bg-white/10 text-white/70');
      if (b.ping) b.ping.style.display = open ? '' : 'none';
      if (b.dot) b.dot.className = b.dotBase + ' ' + (open ? 'bg-green-300' : 'bg-white/60');
      b.text.textContent = open ? T.openNow : T.closedNow;
    });
  }
  function officeHours() {
    d.querySelectorAll('span[role="status"]').forEach(function (st) {
      var row = st.parentElement, lead = st.nextElementSibling, count = lead && lead.querySelector('.tabular-nums');
      if (!count || !st.querySelector('.size-2')) return;
      var dots = [].slice.call(st.querySelectorAll('.size-2 > span'));
      var label = [].filter.call(st.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); })[0];
      var leadText = [].filter.call(lead.childNodes, function (n) { return n.nodeType === 3; })[0];
      if (!label || !leadText) return;
      var note = row.nextElementSibling && row.nextElementSibling.tagName === 'P' ? row.nextElementSibling : null;
      var list = note && note.nextElementSibling, rows = list ? [].slice.call(list.children) : [];
      var strip = function (c) { return c.replace(/\s*(bg|text)-(emerald|amber|primary)[^\s]*/g, '').replace(/\s*bg-primary\/10/g, '').trim(); };
      offBoxes.push({ badge: st, badgeBase: strip(st.className), dots: dots, dotBase: dots.map(function (x) { return strip(x.className); }), label: label, lead: leadText, count: count, note: note, rows: rows });
    });
    d.querySelectorAll('span.rounded-full').forEach(function (el) {
      if (!/bg-green-400\/15|bg-white\/10/.test(el.className) || !el.querySelector('.h-1\\.5')) return;
      var t = [].filter.call(el.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); })[0];
      if (!t) return;
      var all = HOURS_T[lang] || HOURS_T.en, txt = t.textContent.trim();
      if (txt !== all.openNow && txt !== all.closedNow) return;
      var ping = el.querySelector('.animate-ping'), dot = [].filter.call(el.querySelectorAll('span span'), function (x) { return !/animate-ping/.test(x.className); })[0];
      offBadges.push({ el: el, base: el.className.replace(/\s*(bg-green-400\/15|text-green-300|bg-white\/10|text-white\/70)/g, '').trim(), ping: ping, dot: dot, dotBase: dot ? dot.className.replace(/\s*(bg-green-300|bg-white\/60)/g, '').trim() : '', text: t });
    });
    if (offBoxes.length || offBadges.length) { officeTick(); setInterval(officeTick, 1000); }
  }
  // ---- the world map of offices/clients (Services): moves to the next city every 4 seconds while on screen,
  // until the visitor picks a city, as on the website
  var mapStopped = false, mapTimer = null;
  function mapCities() {
    var all = [].filter.call(d.querySelectorAll('button[aria-pressed][aria-label]'), function (b) { return /,/.test(b.getAttribute('aria-label')); });
    if (all.length < 4) return null;
    var sec = all[0].closest('section');
    return sec ? all.filter(function (b) { return b.closest('section') === sec; }) : null;
  }
  function mapCycle() {
    if (!mapCities()) return;
    d.addEventListener('click', function (e) { if (e.isTrusted && e.target.closest && e.target.closest('button[aria-pressed][aria-label]')) mapStopped = true; }, true);
    mapTimer = setInterval(function () {
      if (mapStopped || d.hidden) return;
      var c = mapCities();
      if (!c) return;
      var r = c[0].closest('section').getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      var i = c.findIndex(function (b) { return b.getAttribute('aria-pressed') === 'true'; });
      c[(i + 1) % c.length].click();
    }, 4000);
  }
  // ---- header: slimmer with a soft shadow once the page is scrolled, as on the website
  var TALL = ['py-3', 'lg:pt-6', 'lg:pb-4'], SLIM = ['py-2', 'shadow-[0_10px_30px_-24px_rgba(0,0,0,0.4)]'], slim = false;
  function headerSize() {
    var h = d.querySelector('header.sticky');
    if (!h) return;
    var y = scrollY;
    var want = slim ? y > 16 : y > 48;
    if (want === slim) return;
    slim = want;
    TALL.forEach(function (c) { h.classList.toggle(c, !slim); });
    SLIM.forEach(function (c) { h.classList.toggle(c, slim); });
  }
  addEventListener('scroll', headerSize, { passive: true });
  // ---- desktop header: tightened step by step until the language button fits on screen
  function fitHeader() {
    var h = d.querySelector('header.sticky');
    if (!h) return;
    h.classList.remove('bl-fit1', 'bl-fit2', 'bl-fit3', 'bl-fit4', 'bl-fit5');
    if (innerWidth < 1024) return;
    var over = function () {
      var lang = [].filter.call(h.querySelectorAll('button[aria-haspopup="listbox"]'), function (b) { return b.getClientRects().length; })[0];
      var row = h.querySelector('.shell > div');
      return (lang && lang.getBoundingClientRect().right > d.documentElement.clientWidth - 4) || (row && row.scrollWidth > row.clientWidth + 1);
    };
    ['bl-fit1', 'bl-fit2', 'bl-fit3', 'bl-fit4', 'bl-fit5'].some(function (c) { if (!over()) return true; h.classList.add(c); return false; });
  }
  var fitT = null;
  addEventListener('resize', function () { clearTimeout(fitT); fitT = setTimeout(fitHeader, 120); });
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(fitHeader);
  // ---- the floating side bar: calculator, WhatsApp, AI assistant, referral gift, account, back to top
  var ICON = {
    calc: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8 7h8M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h.01M15.5 18h.01"/></svg>',
    wa: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35zM12.05 21.5h-.01a9.43 9.43 0 01-4.8-1.31l-.35-.2-3.57.93.95-3.48-.22-.36a9.42 9.42 0 01-1.45-5.03c0-5.2 4.24-9.44 9.45-9.44 2.52 0 4.89.99 6.67 2.77a9.37 9.37 0 012.76 6.68c0 5.2-4.24 9.44-9.43 9.44zm8.04-17.48A11.3 11.3 0 0012.05.7C5.78.7.67 5.8.67 12.07c0 2 .52 3.96 1.52 5.69L.57 23.7l6.08-1.6a11.33 11.33 0 005.4 1.38h.01c6.27 0 11.38-5.1 11.38-11.37 0-3.04-1.18-5.9-3.35-8.05z"/></svg>',
    gift: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.5 12.572 12 20l-7.5-7.428A5 5 0 1 1 12 6.006a5 5 0 1 1 7.5 6.572" fill="currentColor" fill-opacity=".12"/><path d="M12 6 8.707 9.293a1 1 0 0 0 0 1.414l.543.543c.69.69 1.81.69 2.5 0l1-1a3.182 3.182 0 0 1 4.5 0l2.25 2.25"/><path d="m12.5 15.5 2 2"/><path d="m15 13 2 2"/></svg>',
    user: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.25" fill="currentColor" fill-opacity=".12"/><circle cx="12" cy="10" r="3.25"/><path d="M6.4 18.6c1.2-2.3 3.2-3.5 5.6-3.5s4.4 1.2 5.6 3.5"/></svg>',
    face: '<svg viewBox="0 0 48 48" width="46" height="46" aria-hidden="true"><defs><clipPath id="blfc"><circle cx="24" cy="24" r="24"/></clipPath></defs><g clip-path="url(#blfc)"><rect width="48" height="48" fill="#fde8e9"/><path d="M8 48c1.5-8.5 8-13 16-13s14.5 4.5 16 13z" fill="#e31e25"/><path d="M19 35l5 5 5-5" fill="#fff"/><rect x="20.5" y="29" width="7" height="7" rx="3" fill="#f2c4a0"/><path d="M13.5 22c0-7.5 4.5-12.5 10.5-12.5S34.5 14.5 34.5 22c0 2.2-.4 4-1 5.5-1.5-6.5-5.5-9.5-9.5-9.5s-8 3-9.5 9.5c-.6-1.5-1-3.3-1-5.5z" fill="#2b1d1a"/><ellipse cx="24" cy="23.5" rx="8.2" ry="9.3" fill="#f6cfae"/><path d="M15.8 21.5c1.5-4.5 4.8-6.8 8.2-6.8 3.6 0 6.7 2.3 8.2 6.8-2.6-2.2-5.4-3.3-8.2-3.3s-5.6 1.1-8.2 3.3z" fill="#2b1d1a"/><circle cx="20.8" cy="24" r="1.1" fill="#2b1d1a"/><circle cx="27.2" cy="24" r="1.1" fill="#2b1d1a"/><path d="M21.5 28.3c1.6 1.3 3.4 1.3 5 0" stroke="#c0574a" stroke-width="1.2" fill="none" stroke-linecap="round"/><path d="M14.8 24a9.2 9.2 0 0118.4 0" stroke="#1b1d1d" stroke-width="1.6" fill="none"/><rect x="12.6" y="22.5" width="3.6" height="6" rx="1.6" fill="#1b1d1d"/><rect x="31.8" y="22.5" width="3.6" height="6" rx="1.6" fill="#1b1d1d"/><path d="M33.6 28.5c0 3-2.2 4.6-5.2 4.8" stroke="#1b1d1d" stroke-width="1.3" fill="none"/><circle cx="27.8" cy="33.3" r="1.2" fill="#e31e25"/></g></svg>',
    bot: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5c1.2-3.6 4.1-5.5 7.5-5.5s6.3 1.9 7.5 5.5"/><path d="M7.6 8.4a4.4 4.4 0 018.8 0"/><path d="M7.2 8.6v2M16.8 8.6v2M16.8 10.6c0 1.3-1.1 2.1-2.5 2.2"/></svg>',
    chat: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.5 8.5 0 01-8.5 8.5c-1.5 0-3-.4-4.2-1.1L3 20l1.1-5.3A8.5 8.5 0 1121 11.5z"/></svg>',
    top: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4.5h12"/><path d="M12 20V9"/><path d="m7 13.5 5-5 5 5"/></svg>'
  };
  function dock() {
    if (d.querySelector('.bl-dock') || /^\/(admin|portal)/.test(location.pathname)) return;
    var calc = calcButton();
    var waGroup = [].filter.call(d.querySelectorAll('div.fixed'), function (x) { return x.querySelector('a[href*="wa.me"]') && /bottom-6/.test(x.className); })[0];
    var wa = waGroup && waGroup.querySelector('a[href*="wa.me"]');
    var top0 = waGroup && waGroup.querySelector('button');
    var chat = d.getElementById('chatBtn');
    var acc = d.querySelector('header a.bl-ic-user');
    var refer = [].filter.call(d.querySelectorAll('footer h2, footer h3'), function (h) { return /referral|référence|empfehl|recomend|реферал|إحالة|tavsiye|推荐/i.test(h.textContent); })[0];
    var bar = d.createElement('div');
    bar.className = 'bl-dock';
    var item = function (key, label, tag, extra) {
      var el = d.createElement(tag || 'button');
      if (!tag || tag === 'button') el.type = 'button';
      el.className = 'bl-dock-btn bl-dock-' + key;
      el.setAttribute('aria-label', label);
      // like the calculator: a round button that widens on hover and shows its name
      el.innerHTML = '<span class="bl-di">' + (ICON[key] || '') + '</span><span class="bl-dl">' + label.replace(/[<>&]/g, '') + '</span>';
      if (extra) extra(el);
      bar.appendChild(el);
      return el;
    };
    if (calc) {
      // as on the website: pulsing rings and a shaking icon; with the mouse over it, it widens and shows "Instant Calculators"
      var cb = item('calc', calc.getAttribute('aria-label') || 'Calculator');
      var words = [].map.call(calc.querySelectorAll('span.flex-col > span'), function (x) { return x.textContent.trim(); });
      cb.removeAttribute('data-tip');
      cb.innerHTML = '<span class="bl-calc-ic"><i class="bl-calc-wave"></i><i class="bl-calc-wave bl-calc-wave2"></i><span class="bl-calc-shake">' + ICON.calc + '</span></span>' +
        (words.length ? '<span class="bl-calc-txt"><small>' + words[0] + '</small><b>' + (words[1] || '') + '</b></span>' : '');
      cb.addEventListener('click', function () { dialog('calc', cb); });
      calc.classList.add('bl-hidden-orig');
    }
    if (wa) { item('wa', wa.getAttribute('aria-label') || 'WhatsApp', 'a', function (el) { el.href = wa.href; el.target = '_blank'; el.rel = 'noopener noreferrer'; }); }
    if (chat) {
      var cl = chat.getAttribute('aria-label') || '';
      var c = item('chat', (d.documentElement.lang || 'en').slice(0, 2) === 'en' || !cl ? 'AI assistant' : cl);
      c.querySelector('.bl-di').innerHTML = ICON.face + '<i class="bl-dock-online"></i>';
      c.classList.add('bl-dock-face');
      c.addEventListener('click', function () { var cb = d.getElementById('chatBtn'); if (cb) cb.click(); });
      // the assistant's own photo as the avatar, once the chat script has set it
      var tries = 0, face = function () { var img = chat.querySelector('img'); if (img && img.src) { c.querySelector('.bl-di').innerHTML = '<img src="' + img.src + '" alt=""><i class="bl-dock-online"></i>'; c.classList.add('bl-dock-face'); } else if (tries++ < 20) setTimeout(face, 500); };
      face();
    }
    var short = function (t) { t = t.replace(/\s+/g, ' ').trim(); if (t.length <= 24) return t; var w = t.split(' '); return w.slice(-3).join(' '); };
    if (refer) { item('gift', short(refer.textContent.trim())).addEventListener('click', function () { var sec = refer.closest('div,section') || refer; scrollTo({ top: sec.getBoundingClientRect().top + scrollY - 120, behavior: 'smooth' }); }); }
    item('user', (acc && acc.getAttribute('aria-label')) || 'My account', 'a', function (el) { el.href = appHref('/portal'); });
    // article pages: an "On this page" button; a tap opens a small window with the article's headings
    if (/\/articles\/[^/]+\/?$/.test(location.pathname)) {
      var heads = [].filter.call(d.querySelectorAll('main article h2'), function (h) { return h.textContent.trim() && !h.closest('.bl-dock,.bl-toc-pop'); });
      if (heads.length > 1) {
        var lang2 = (d.documentElement.lang || 'en').slice(0, 2);
        var tocLabel = { ar: 'في هذه الصفحة', ru: 'На этой странице', de: 'Auf dieser Seite', es: 'En esta página', fr: 'Sur cette page', tr: 'Bu sayfada', zh: '本页内容', hi: 'इस पेज पर', ur: 'اس صفحے پر', fa: 'در این صفحه' }[lang2] || 'On this page';
        var tb = item('toc', tocLabel);
        tb.querySelector('.bl-di').innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2" fill="currentColor"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor"/></svg>';
        var pop = d.createElement('div'); pop.className = 'bl-toc-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', tocLabel);
        var html = '<div class="bl-toc-h"><b></b><button type="button" class="bl-toc-x" aria-label="Close">×</button></div><ol>';
        heads.forEach(function (h, k) { if (!h.id) h.id = 'bl-sec-' + (k + 1); html += '<li><a href="#' + h.id + '"></a></li>'; });
        pop.innerHTML = html + '</ol>';
        pop.querySelector('b').textContent = tocLabel;
        [].forEach.call(pop.querySelectorAll('a'), function (a, k) { a.textContent = heads[k].textContent.trim(); a.addEventListener('click', function (e) { e.preventDefault(); pop.classList.remove('is-on'); scrollTo({ top: heads[k].getBoundingClientRect().top + scrollY - 110, behavior: 'smooth' }); }); });
        pop.querySelector('.bl-toc-x').addEventListener('click', function () { pop.classList.remove('is-on'); });
        tb.addEventListener('click', function (e) { e.stopPropagation(); pop.classList.toggle('is-on'); });
        d.addEventListener('click', function (e) { if (!pop.contains(e.target) && !tb.contains(e.target)) pop.classList.remove('is-on'); });
        d.body.appendChild(pop);
      }
    }
    var up = item('top', (top0 && top0.getAttribute('aria-label')) || 'Back to top');
    up.classList.add('bl-dock-top');
    up.addEventListener('click', function () { scrollTo({ top: 0, behavior: 'smooth' }); });
    if (waGroup) waGroup.classList.add('bl-hidden-orig');
    d.body.appendChild(bar);
    d.documentElement.classList.add('bl-has-dock');
    var showTop = function () { up.classList.toggle('is-on', scrollY > 500); };
    addEventListener('scroll', showTop, { passive: true }); showTop();
  }
  // ---- "Step 1 … 4" cards: the dark card moves on by itself every 6 seconds with a filling red bar; a card can be picked
  var SC = {
    card: ['border-ink bg-ink shadow-2xl shadow-ink/25 lg:-translate-y-2', 'border-line bg-white shadow-sm hover:-translate-y-1 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/10'],
    icon: ['bg-primary text-white', 'bg-primary/10 text-primary'],
    num: ['text-white/15', 'text-ink/[0.07]'],
    step: ['text-primary', 'text-muted'],
    title: ['text-white', 'text-ink'],
    desc: ['text-white/75', 'text-muted'],
    strong: ['text-white', 'text-ink']
  };
  function swap(el, key, on) { if (!el) return; var a = SC[key][on ? 1 : 0].split(' '), b = SC[key][on ? 0 : 1].split(' '); a.forEach(function (c) { el.classList.remove(c); }); b.forEach(function (c) { el.classList.add(c); }); }
  function stepCards() {
    d.querySelectorAll('.grid').forEach(function (grid) {
      var cards = [].filter.call(grid.querySelectorAll('.rounded-3xl.border.cursor-pointer'), function (c) { return /duration-500/.test(c.className) && c.querySelector('h3'); });
      if (cards.length < 3 || grid.hasAttribute('data-bl-steps')) return;
      grid.setAttribute('data-bl-steps', '1');
      var cur = Math.max(0, cards.findIndex(function (c) { return c.classList.contains('bg-ink'); })), timer = null;
      var set = function (k) {
        cur = k;
        cards.forEach(function (c, i) {
          var on = i === k;
          swap(c, 'card', on);
          var head = c.firstElementChild, spans = head ? head.children : [];
          swap(spans[0], 'icon', on); swap(spans[1], 'num', on);
          var ps = c.querySelectorAll(':scope > p');
          swap(ps[0], 'step', on); swap(ps[1], 'desc', on);
          swap(c.querySelector('h3 > *'), 'title', on);
          c.querySelectorAll('p strong').forEach(function (x) { swap(x, 'strong', on); });
          var bar = c.querySelector(':scope > span.absolute');
          if (bar) bar.remove();
          if (on) {
            bar = d.createElement('span');
            bar.className = 'absolute inset-x-0 bottom-0 h-1 bg-white/10';
            bar.innerHTML = '<span class="hx-anim block h-full origin-left bg-primary" style="transform:scaleX(0);animation:hx-progress 6000ms linear both"></span>';
            c.appendChild(bar);
          }
        });
        clearTimeout(timer);
        timer = setTimeout(function () { set((cur + 1) % cards.length); }, 6000);
      };
      cards.forEach(function (c, i) { c.addEventListener('click', function () { set(i); }); });
      // starts when the cards come into view
      if ('IntersectionObserver' in window) {
        var io2 = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io2.disconnect(); set(cur); } }, { threshold: 0.3 });
        io2.observe(grid);
      } else set(cur);
    });
  }
  // the feedback popup, in its own small file (it decides itself whether to show)
  function feedbackPopup() {
    if (/^\/(admin|portal)/.test(location.pathname)) return;
    var sc = d.createElement('script'); sc.src = '/bl-feedback.js?v=' + VER; sc.defer = true; d.body.appendChild(sc);
  }
  // lines that fill with colour when they come into view (e.g. Contact us: the line joining the three steps)
  function fillLines() {
    var ls = [].filter.call(d.querySelectorAll('[style*="scaleX(0)"],[style*="scaleY(0)"]'), function (e) { return /transition/.test(e.getAttribute('style') || '') && !e.closest('.bl-dock'); });
    if (!ls.length) return;
    var go = function (e) { e.style.transform = /scaleY/.test(e.getAttribute('style')) ? 'scaleY(1)' : 'scaleX(1)'; };
    if (!('IntersectionObserver' in window)) { ls.forEach(go); return; }
    // the line itself is only 2px high: watch the block it sits in
    var io = new IntersectionObserver(function (en) { en.forEach(function (x) { if (x.isIntersecting) { (x.target.__blFill || []).forEach(go); io.unobserve(x.target); } }); }, { rootMargin: '0px 0px -15% 0px' });
    ls.forEach(function (e) { var box = (e.parentElement && e.parentElement.parentElement) || e; (box.__blFill = box.__blFill || []).push(e); io.observe(box); });
  }
  // "On this page" lists (and their chips on phones): the item of the part being read is highlighted while scrolling
  function scrollSpy() {
    var groups = [];
    var add = function (links) {
      links = links.filter(function (a) { var id = decodeURIComponent(a.getAttribute('href').slice(1)); return id && d.getElementById(id); });
      if (links.length < 2) return;
      var on = links.filter(function (a) { return /\b(bg-primary|text-primary|font-bold)\b/.test(a.className) && /bg-primary/.test(a.className); })[0] || links[0];
      var off = links.filter(function (a) { return a !== on; })[0];
      groups.push({ links: links, look: lookDiff(on, off), cur: on });
    };
    d.querySelectorAll('nav[aria-label="Table of contents"]').forEach(function (n) { add([].slice.call(n.querySelectorAll('a[href^="#"]'))); });
    var chips = [].slice.call(d.querySelectorAll('a[id^="chip-"][href^="#"]'));
    if (chips.length) add(chips);
    if (!groups.length) return;
    var targets = groups[0].links.map(function (a) { return d.getElementById(decodeURIComponent(a.getAttribute('href').slice(1))); });
    var pick = function () {
      var id = targets[0].id;
      targets.forEach(function (t) { if (t.getBoundingClientRect().top <= Math.max(220, innerHeight * 0.35)) id = t.id; });
      if (innerHeight + scrollY >= d.documentElement.scrollHeight - 4) id = targets[targets.length - 1].id;
      groups.forEach(function (g) {
        var a = g.links.filter(function (x) { return x.getAttribute('href') === '#' + id; })[0];
        if (!a || a === g.cur) return;
        g.links.forEach(function (x) { applyLook(x, g.look, x === a); });
        g.cur = a;
        // keep the highlighted item in sight inside its list
        var box = a.closest('nav') || a.parentElement;
        if (box && box.scrollHeight > box.clientHeight + 2) { var r = a.getBoundingClientRect(), b = box.getBoundingClientRect(); if (r.top < b.top + 30 || r.bottom > b.bottom - 10) box.scrollTop += r.top - b.top - box.clientHeight / 3; }
        if (box && box.scrollWidth > box.clientWidth + 2) box.scrollLeft = a.offsetLeft - 16;
      });
    };
    var tk = false;
    addEventListener('scroll', function () { if (!tk) { tk = true; requestAnimationFrame(function () { tk = false; pick(); }); } }, { passive: true });
    pick();
  }
  // card rows that scroll sideways: round arrows on both sides (only when there is more to see)
  function sliderArrows() {
    var rtl = (d.documentElement.dir || '') === 'rtl';
    var svg = function (dir) { return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (dir < 0 ? 'M15 18l-6-6 6-6' : 'M9 18l6-6-6-6') + '"/></svg>'; };
    [].forEach.call(d.querySelectorAll('.overflow-x-auto.snap-x'), function (row) {
      if (row.__blArrows || !row.parentElement || row.closest('header,footer,nav,table')) return;
      row.__blArrows = 1;
      var host = row.parentElement;
      if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
      var mk = function (dir) {
        var b = d.createElement('button');
        b.type = 'button';
        b.className = 'bl-slide-btn ' + (dir < 0 ? 'bl-slide-prev' : 'bl-slide-next');
        b.setAttribute('aria-label', dir < 0 ? 'Previous' : 'Next');
        b.innerHTML = svg(rtl ? -dir : dir);
        b.style.top = (row.offsetTop + row.offsetHeight / 2) + 'px';
        b.addEventListener('click', function (e) {
          e.preventDefault(); e.stopPropagation();
          var card = row.firstElementChild;
          var step = card ? card.getBoundingClientRect().width + parseFloat(getComputedStyle(row).columnGap || 20) : row.clientWidth * 0.8;
          row.scrollBy({ left: (rtl ? -dir : dir) * step, behavior: 'smooth' });
        });
        host.appendChild(b);
        return b;
      };
      var prev = mk(-1), next = mk(1);
      var upd = function () {
        var max = row.scrollWidth - row.clientWidth - 2, x = Math.abs(row.scrollLeft);
        var more = max > 4;
        prev.hidden = next.hidden = !more;
        prev.classList.toggle('is-off', x <= 2);
        next.classList.toggle('is-off', x >= max);
        prev.style.top = next.style.top = (row.offsetTop + row.offsetHeight / 2) + 'px';
        // keep the right arrow clear of the floating side bar on computers
        var hr = host.getBoundingClientRect(), dock = d.querySelector('.bl-dock');
        var lim = dock && innerWidth >= 1024 ? dock.getBoundingClientRect().left - 12 : innerWidth - 8;
        var over = Math.max(0, hr.right - lim);
        next.style.right = (over ? over + 4 : -6) + 'px';
        prev.style.left = (hr.left < 8 ? 8 - hr.left : -6) + 'px';
      };
      row.addEventListener('scroll', function () { requestAnimationFrame(upd); }, { passive: true });
      addEventListener('resize', upd);
      setTimeout(upd, 300); upd();
    });
  }
  function start() {
    sliderArrows();
    scrollSpy();
    fillLines();
    feedbackPopup();
    stepCards();
    dock();
    fitHeader();
    headerSize();
    propertySlider();
    mapCycle();
    exactFee(d);
    officeHours();
    counters();
    timelines();
    // menus and popups loaded in the background as soon as the page is shown, so they open at once
    var pre = function () { ui().then(function () {
      // the pictures of the menus too, so a menu opens with its pictures
      var seen = {};
      Object.keys(parts).forEach(function (k) { if (!/^ctl:|^mob:/.test(k)) return; (parts[k].match(/(?:src|srcset|srcSet)="(\/[^" ]+)/g) || []).forEach(function (m) { var u = m.replace(/^[^"]*"/, ''); if (!seen[u]) { seen[u] = 1; var im = new Image(); im.src = u; } }); });
    }); };
    if ('requestIdleCallback' in window) requestIdleCallback(pre, { timeout: 2500 }); else setTimeout(pre, 1200);
    ['pointerover', 'touchstart', 'focusin'].forEach(function (ev) { var h = d.querySelector('header'); if (h) h.addEventListener(ev, function () { ui(); }, { once: true, passive: true }); });
    ctaCopy();
    appLinks();
    setTimeout(appLinks, 1500);
    setTimeout(chatAboveCalc, 300);
    learnFaq();
    watch(d);
    cookie();
    // the parts are fetched while the visitor reads, so menus open at once
    if ('requestIdleCallback' in window) requestIdleCallback(ui); else setTimeout(ui, 1200);
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
})();

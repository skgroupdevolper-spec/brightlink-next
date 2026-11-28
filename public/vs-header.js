/* Brightlink - header account icon: opens a small menu. Signed-in clients get "My dashboard"
(the client dashboard), the team the admin; everyone else "Log in". "Track Application" is in the same menu. */
(function () {
  'use strict';
  var wrap = document.querySelector('.vs-acct-wrap');
  if (!wrap) return;
  var btn = wrap.querySelector('.vs-acct');
  var go = wrap.querySelector('.vs-acct-go');

  function setOpen(on) {
    // phones: the menu sits just under the icon, across the screen
    if (on) wrap.style.setProperty('--vs-acct-top', Math.round(btn.getBoundingClientRect().bottom + 10) + 'px');
    wrap.classList.toggle('open', on);
    btn.setAttribute('aria-expanded', on ? 'true' : 'false');
  }
  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    setOpen(!wrap.classList.contains('open'));
  });
  document.addEventListener('click', function (e) {
    if (!wrap.contains(e.target)) setOpen(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && wrap.classList.contains('open')) {
      setOpen(false);
      btn.focus();
    }
  });

  if (!window.fetch || !go) return;
  fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      var u = d && d.user;
      if (!u) return;
      wrap.classList.add('in');
      var staff = u.role === 'ADMIN' || u.role === 'EDITOR';
      go.href = staff ? '/admin' : '/portal';
      var label = go.querySelector('span');
      if (label) label.textContent = staff ? 'Admin' : go.getAttribute('data-in') || label.textContent;
      if (u.name) btn.setAttribute('title', u.name);
    })
    .catch(function () {});
})();

/* Home page "free consultation" form: besides opening WhatsApp (the site's own script), the request is saved in
Admin → Leads and the team gets the email alert. */
(function () {
  'use strict';
  var form = document.getElementById('lead-form');
  if (!form) return;
  var val = function (id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
  form.addEventListener('submit', function () {
    setTimeout(function () {
      if (form.querySelector('.field.invalid')) return; // the site's checks did not pass
      var nat = document.querySelector('#ld-nationality .cselect-label:not(.placeholder)');
      var natText = nat ? String(nat.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80) : '';
      var visa = document.getElementById('ld-visa');
      var visaText = visa && visa.selectedIndex >= 0 ? String(visa.options[visa.selectedIndex].text || '').trim() : '';
      var D = window.DVP || {};
      if (!D.logLead) return;
      D.logLead('consultation', {
        name: val('ld-name'),
        phone: val('ld-phone'),
        subject: 'Free consultation',
        message: 'Nationality: ' + (natText || '-') + '\nVisa type: ' + (visaText || '-')
      });
    }, 0);
  });
})();

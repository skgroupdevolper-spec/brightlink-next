/* Visa calculator (the calculator page): the same choices and figures as brightlink.ae's, worked out in the browser */
(function () {
  'use strict';
  // fee figures and rules, as published on brightlink.ae
  var N = {};
  (e=>{"use strict";e.i(47030);let a="https://www.familyvisa.ae/property-visa/",t="https://www.familyvisa.ae/golden-visa/",n=(e,a,t)=>({lines:e,total:e.reduce((e,a)=>e+a.amount,0),status:a,source:t,checked:"2026-10-07"}),i=e=>Math.round(100*e)/100,l={medicalNormal:320,medicalVip:750,familyFile:203,familyFileGolden:283,fv:{entryInside:989,entryOutside:339,changeStatus:630,stamp:410,eid:385},investorFamily:{entryInside:1102,entryOutside:452,changeStatus:675,stamp:410,eid:385},newborn:{bcArabic:70,bcEnglish:70,mofa:150,bcDelivery:20,mofaDelivery:25,goldenStamp:1500}};function r(e,a){if("vip"!==a)return e;let t=e.lines.map(e=>e.label.startsWith("Medical fitness")?{label:"Medical fitness (VIP)",amount:l.medicalVip}:e);return{...e,lines:t,total:t.reduce((e,a)=>e+a.amount,0)}}function s(e){let a=[],i="children"!==e.relation;if("golden"===e.sponsor){let l=i?r(u.dependentAdult,e.medical):u.dependentChildUnder18;return a.push(...l.lines.map(e=>({...e}))),e.firstFamilyFile&&a.push({label:"Family file opening (one-off)",amount:u.familyFileOpening}),n(a,"reference",t)}let s="employee"===e.sponsor?l.fv:l.investorFamily,o=(e.sponsor,"Entry permit (inside UAE)");if("renewal"!==e.application&&("inside"===e.location?(a.push({label:o,amount:s.entryInside}),a.push({label:"Change of status",amount:s.changeStatus})):a.push({label:"Entry permit (outside UAE)",amount:s.entryOutside})),i){let t="vip"===e.medical;a.push({label:t?"Medical fitness (VIP)":"Medical fitness (normal)",amount:t?l.medicalVip:l.medicalNormal})}return a.push({label:"Emirates ID (2 years)",amount:"employee"===e.sponsor?l.fv.eid:l.investorFamily.eid}),a.push({label:"Visa stamping",amount:s.stamp}),e.firstFamilyFile&&"new"===e.application&&a.push({label:"Family file opening (one-off)",amount:l.familyFile}),n(a,"reference","https://www.familyvisa.ae/")}function o(e){let a=l.newborn,t=[{label:"Birth certificate (Arabic)",amount:a.bcArabic}];if(e.englishCopy&&t.push({label:"Birth certificate (English)",amount:a.bcEnglish}),a.bcDelivery>0&&t.push({label:"Birth certificate delivery",amount:a.bcDelivery}),t.push({label:"MOFA attestation",amount:a.mofa}),a.mofaDelivery>0&&t.push({label:"MOFA delivery",amount:a.mofaDelivery}),"golden"===e.sponsor)t.push({label:"Emirates ID (10 years)",amount:u.applicant.lines[1].amount}),t.push({label:"Golden Visa stamping",amount:a.goldenStamp});else{let a=l.fv.eid,n="employee"===e.sponsor?l.fv.stamp:l.investorFamily.stamp;t.push({label:"Emirates ID (2 years)",amount:a}),t.push({label:"Visa stamping",amount:n})}return n(t,"reference","https://www.familyvisa.ae/new-born/")}let m={golden10:n([{label:"DLD and admin fees",amount:5284},{label:"Immigration and visa",amount:2710},{label:"Emirates ID (10 years)",amount:1185},{label:"Medical fitness (normal)",amount:l.medicalNormal}],"reference",a),retirement5:n([{label:"DLD and admin fees",amount:3124},{label:"Immigration fees",amount:2260},{label:"Emirates ID (5 years)",amount:685},{label:"Medical fitness (normal)",amount:l.medicalNormal}],"reference",a),investor2:n([{label:"Police clearance certificate (PCC)",amount:220},{label:"DLD block and recommendation",amount:2020},{label:"DLD trade licence",amount:4041},{label:"Establishment card",amount:575},{label:"Entry permit",amount:1126},{label:"Change of status",amount:675},{label:"Visa stamping",amount:550},{label:"Emirates ID (2 years)",amount:385},{label:"Medical fitness (normal)",amount:l.medicalNormal}],"reference",a)},u={applicant:n([{label:"Immigration and visa",amount:2710},{label:"Emirates ID (10 years)",amount:1185},{label:"Medical fitness (normal)",amount:l.medicalNormal}],"reference",t),dependentAdult:n([{label:"Immigration and visa",amount:2710},{label:"Emirates ID (10 years)",amount:1185},{label:"Medical fitness (adults only)",amount:l.medicalNormal}],"reference",t),dependentChildUnder18:n([{label:"Immigration and visa",amount:2710},{label:"Emirates ID (10 years)",amount:1185}],"reference",t),familyFileOpening:283},c={childOutsideFrom:s({sponsor:"employee",relation:"children",application:"new",location:"outside",firstFamilyFile:!1}),spouseInside:s({sponsor:"employee",relation:"spouse",application:"new",location:"inside",firstFamilyFile:!1}),spouseOutside:s({sponsor:"employee",relation:"spouse",application:"new",location:"outside",firstFamilyFile:!1}),childInside:s({sponsor:"employee",relation:"children",application:"new",location:"inside",firstFamilyFile:!1}),parents:s({sponsor:"employee",relation:"parents",application:"new",location:"inside",firstFamilyFile:!1}),renewalSpouseParents:s({sponsor:"employee",relation:"spouse",application:"renewal",location:"inside",firstFamilyFile:!1}),renewalChildren:s({sponsor:"employee",relation:"children",application:"renewal",location:"inside",firstFamilyFile:!1})},d={sponsor2yearBothCopies:o({sponsor:"employee",englishCopy:!0}),sponsor2yearArabicOnly:o({sponsor:"employee",englishCopy:!1}),sponsorGoldenBothCopies:o({sponsor:"golden",englishCopy:!0}),sponsorGoldenArabicOnly:o({sponsor:"golden",englishCopy:!1})},p={spouse:c.spouseOutside.total,children:c.childOutsideFrom.total,parents:c.parents.total,newborn:d.sponsor2yearArabicOnly.total},f={offer_unskilled:{label:"Offer letter — unskilled",amount:i(279)},offer_ug:{label:"Offer letter — skilled (UG/diploma)",amount:i(1061.58)},offer_pg:{label:"Offer letter — skilled (postgraduate)",amount:i(1111.94)},offer_phd:{label:"Offer letter — skilled (PhD)",amount:i(1162.3)},labor_insurance:{label:"Labour insurance",amount:i(189)},labor_pay_cat1:{label:"MOHRE labour fee — category 1",amount:i(328)},labor_pay_cat2:{label:"MOHRE labour fee — category 2",amount:i(1284)},labor_pay_cat3:{label:"MOHRE labour fee — category 3",amount:i(3550.35)},entry_inside:{label:"Entry permit — inside UAE",amount:i(1125.65)},entry_outside:{label:"Entry permit — outside UAE",amount:i(475.65)},change_status:{label:"Change of status",amount:i(675.65)},medical_normal:{label:"Medical — normal",amount:i(320)},medical_vip:{label:"Medical — VIP",amount:i(750)},emirates_id:{label:"Emirates ID",amount:i(390)},tawjeeh:{label:"Tawjeeh and submission",amount:i(152.28)},iloe_low:{label:"ILOE insurance — salary AED 15k or below",amount:i(140)},iloe_high:{label:"ILOE insurance — salary above AED 15k",amount:i(280)},visa_stamping:{label:"Visa stamping",amount:i(546.65)},renewal_typing:{label:"Renewal typing",amount:i(76.14)},renewal_sub_c2_sk:{label:"Renewal submission — cat 2, skilled",amount:i(1286)},renewal_sub_c2_un:{label:"Renewal submission — cat 2, unskilled",amount:i(1360.85)},renewal_sub_c3_sk:{label:"Renewal submission — cat 3, skilled",amount:i(3550)},renewal_sub_c3_un:{label:"Renewal submission — cat 3, unskilled",amount:i(3691)},work_permit:{label:"Work permit",amount:i(126.28)},intern_permit:{label:"Part-time / intern permit",amount:i(126.28)},submission:{label:"Submission",amount:i(76.14)},labor_pay_wp:{label:"MOHRE labour fee — work permit",amount:i(327)},labor_pay_pt:{label:"MOHRE labour fee — part-time",amount:i(76.14)},labor_cancel:{label:"Labour cancellation",amount:i(76.14)},labor_submission_cxl:{label:"Labour submission",amount:i(76.14)},imm_cancel_inside:{label:"Immigration cancellation — inside UAE",amount:i(225.65)},imm_cancel_outside:{label:"Immigration cancellation — outside UAE",amount:i(326)}};m.golden10.total,m.retirement5.total,m.investor2.total,u.applicant.total,c.spouseInside.total,c.childOutsideFrom.total,d.sponsor2yearArabicOnly.total,e.s(["buildFamilyDependentFeeSet",0,s,"buildNewbornFeeSet",0,o,"buildProFeeSet",0,function(e){let a=[],{category:t}=e;return"new_visa"===t?(a.push(e.education??"offer_unskilled","labor_insurance",e.mohreCat??"labor_pay_cat1",e.location??"entry_outside"),"entry_inside"===e.location&&a.push("change_status"),a.push(e.medical??"medical_normal","emirates_id","tawjeeh",e.iloe??"iloe_low","visa_stamping")):"renewal"===t?a.push("renewal_typing",e.renewalTier??"renewal_sub_c2_sk","labor_insurance",e.medical??"medical_normal","emirates_id",e.iloe??"iloe_low","visa_stamping"):"relative"===t||"golden_wp"===t?a.push("work_permit","submission","labor_insurance","labor_pay_wp"):"parttime"===t?a.push("intern_permit","submission","labor_insurance","labor_pay_pt"):"cancellation"===t&&a.push("labor_cancel","labor_submission_cxl",e.cancelLocation??"imm_cancel_inside"),n(a.map(e=>{let a=f[e];return{label:a?.label??e,amount:a?.amount??0}}),"reference","https://800docs.ae/pro-services/")},"buildRetirementDependentFeeSet",0,function(e,t,i){let r=[{label:"Immigration fees",amount:2260},{label:"Emirates ID (5 years)",amount:685}];if("adult"===e){let e="vip"===i;r.push({label:e?"Medical fitness (VIP)":"Medical fitness (normal)",amount:e?l.medicalVip:l.medicalNormal})}return t&&r.push({label:"Family file opening (one-off)",amount:l.familyFile}),n(r,"reference",a)},"commonFees",0,l,"familyFromPrices",0,p,"goldenRouteFees",0,u,"proCategories",0,[{id:"new_visa",name:"New employee visa",blurb:"Offer letter through residence stamping.",from:2821},{id:"renewal",name:"Employee visa renewal",blurb:"No entry permit or status change.",from:2948},{id:"relative",name:"Work permit — family visa holder",blurb:"Employee already on a relative visa.",from:718},{id:"golden_wp",name:"Work permit — Golden Visa holder",blurb:"Employee holds a Golden Visa.",from:718},{id:"parttime",name:"Part-time / intern permit",blurb:"MOHRE part-time work permit.",from:468},{id:"cancellation",name:"Visa cancellation",blurb:"Labour and immigration cancellation.",from:378}],"propertyFees",0,m,"verifyLinks",0,[{label:"GDRFA Dubai services",href:"https://www.gdrfad.gov.ae/en/services"},{label:"ICP smart services",href:"https://icp.gov.ae"},{label:"Dubai Land Department",href:"https://dubailand.gov.ae"},{label:"u.ae Golden visa",href:"https://u.ae/en/information-and-services/visa-and-emirates-id/residence-visas/golden-visa"}],"withMedical",0,r])})({ i: function () { return {}; }, s: function (a) { for (var k = 0; k < a.length; k += 3) N[a[k]] = a[k + 2]; } });
  // ---- the screen (as brightlink.ae's visa calculator; texts in the page's language)
  var d = document;
  var lang = (location.pathname.match(/^\/([a-z]{2})(?=\/|$)/) || [])[1] || 'en';
  var M = {}, DICT = {};
  var SEP = { ar: ',', zh: ',', de: '.', es: '.', tr: '.', fr: ' ', ru: ' ' }, DEC = { ar: '.', zh: '.', de: ',', es: ',', tr: ',', fr: ',', ru: ',' };
  var FROM = { ar: function (e) { return 'ابتداءً من ' + e + ' درهم'; }, ru: function (e) { return 'От ' + e + ' AED'; }, de: function (e) { return 'Ab ' + e + ' AED'; }, es: function (e) { return 'Desde ' + e + ' AED'; }, fr: function (e) { return 'À partir de ' + e + ' AED'; }, tr: function (e) { return e + " AED'den başlayan"; }, zh: function (e) { return e + ' 迪拉姆起'; } };
  function num(e, t) { var p = e.replace(/,/g, '').split('.'), r = p[0], s = r; if (r.length > (t === 'es' ? 4 : 3)) s = r.replace(/\B(?=(\d{3})+(?!\d))/g, SEP[t]); return p[1] ? s + DEC[t] + p[1] : s; }
  function aed(e) {
    if (!SEP[lang] || e.indexOf('AED') < 0) return;
    var m = /^(From )?AED ([\d][\d,]*(?:\.\d+)?)(\+)?(\*)?$/.exec(e.trim());
    if (!m) return;
    var v = num(m[2], lang) + (m[3] || '');
    return (m[1] ? FROM[lang](v) : lang === 'ar' ? v + ' درهم' : lang === 'zh' ? v + ' 迪拉姆' : 'AED ' + v) + (m[4] || '');
  }
  /** English figures and labels in the page's language */
  function L(e) {
    if (typeof e === 'string') {
      if (DICT[e] !== undefined) return DICT[e];
      var a = aed(e); if (a !== undefined) return a;
      var r = e.match(/^(\s*)([\s\S]*?)(\s*)$/);
      if (r && (r[1] || r[3]) && DICT[r[2]] !== undefined) return r[1] + DICT[r[2]] + r[3];
      return e;
    }
    if (Array.isArray(e)) return e.map(L);
    if (e && typeof e === 'object') { var o = {}; for (var k in e) o[k] = L(e[k]); return o; }
    return e;
  }
  function f(k) { var v = k.split('.').reduce(function (o, x) { return o && o[x]; }, M); return v == null ? k : v; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var loc = function (n) { return Number(n).toLocaleString('en-US'); };
  var STATUS = { official: { cls: 'bg-emerald-100 text-emerald-800', key: 'official' }, reference: { cls: 'bg-amber-100 text-amber-900', key: 'reference' }, unverified: { cls: 'bg-red-100 text-red-800', key: 'unverified' } };
  var PRO_IDS = N.proCategories.map(function (e) { return e.id; });

  var q = new URLSearchParams(location.search), init = q.get('route') || '', initPro = q.get('category') || q.get('service') || '';
  var S = {
    v: init === 'pro' ? 'pro' : /^(golden10|retirement5|investor2)$/.test(init) ? 'property' : /^(company|manager|deposit)$/.test(init) ? 'golden' : init === 'newborn' ? 'newborn' : 'family',
    j: /^(retirement5|investor2)$/.test(init) ? init : 'golden10', N: /^(manager|deposit)$/.test(init) ? init : 'company',
    C: 0, F: 0, H: true, U: true, L: 'spouse', A: 'new', O: 'inside', B: 'employee', I: true, P: 'normal', Q: 'normal', W: 'inside', J: 'employee', Y: true,
    ee: PRO_IDS.indexOf(initPro) >= 0 ? initPro : 'new_visa', el: 'offer_unskilled', ei: 'labor_pay_cat1', es: 'entry_outside', er: 'medical_normal', ec: 'iloe_low', em: 'renewal_sub_c2_sk', eb: 'imm_cancel_inside'
  };

  function result() {
    var h = L(N.goldenRouteFees), x = L(N.commonFees), g = L(N.proCategories), e, a, l, t;
    if (S.v === 'property') {
      e = N.withMedical(N.propertyFees[S.j === 'golden10' ? 'golden10' : S.j === 'retirement5' ? 'retirement5' : 'investor2'], S.Q);
      a = S.j === 'golden10' ? '10-year Golden Visa' : S.j === 'retirement5' ? '5-year Retirement Visa' : '2-year Investor Visa';
      l = e.lines.slice(); t = e.total;
      var add = function (name, set, n) { if (n <= 0) return; if (n === 1) { set.lines.forEach(function (x) { l.push({ label: x.label + ' (dependant)', amount: x.amount }); }); t += set.total; return; } l.push({ label: name + ' x ' + n, amount: set.total * n }); t += set.total * n; };
      if (S.C > 0 || S.F > 0) {
        if (S.j === 'golden10') { add('Adult dependants', N.withMedical(N.goldenRouteFees.dependentAdult, S.Q), S.C); add('Children under 18', h.dependentChildUnder18, S.F); if (S.H) { l.push({ label: 'First-time family file (one-off)', amount: h.familyFileOpening }); t += h.familyFileOpening; } }
        else if (S.j === 'retirement5') { add('Adult dependants', N.buildRetirementDependentFeeSet('adult', false, S.Q), S.C); add('Children under 18', N.buildRetirementDependentFeeSet('child', false), S.F); if (S.H && S.C + S.F > 0) { l.push({ label: 'First-time family file (one-off)', amount: x.familyFile }); t += x.familyFile; } }
        else { add('Adult dependants', N.buildFamilyDependentFeeSet({ sponsor: 'investor', relation: 'spouse', application: 'new', location: S.W, firstFamilyFile: false, medical: S.Q }), S.C); add('Children under 18', N.buildFamilyDependentFeeSet({ sponsor: 'investor', relation: 'children', application: 'new', location: S.W, firstFamilyFile: false }), S.F); if (S.H && S.C + S.F > 0) { l.push({ label: 'First-time family file (one-off)', amount: x.familyFile }); t += x.familyFile; } }
      }
      return { title: a + ', main applicant' + (S.C + S.F > 0 ? ' and family' : ''), lines: l, total: t, status: e.status };
    }
    if (S.v === 'golden') {
      var rn = S.N === 'company' ? 'Company owner' : S.N === 'manager' ? 'Manager / executive' : 'Fixed deposit';
      a = N.withMedical(N.goldenRouteFees.applicant, S.Q); l = a.lines.slice(); t = a.total;
      if (S.C > 0) { var ad = N.withMedical(N.goldenRouteFees.dependentAdult, S.Q).total * S.C; l.push({ label: 'Adult dependants x ' + S.C, amount: ad }); t += ad; }
      if (S.F > 0) { var ch = h.dependentChildUnder18.total * S.F; l.push({ label: 'Children under 18 x ' + S.F, amount: ch }); t += ch; }
      if (S.C + S.F > 0 && S.H) { l.push({ label: 'First-time family file (one-off)', amount: h.familyFileOpening }); t += h.familyFileOpening; }
      return { title: 'Golden Visa, ' + rn + ' route', lines: l, total: t, status: a.status };
    }
    if (S.v === 'family') {
      e = N.buildFamilyDependentFeeSet({ sponsor: S.B, relation: S.L, application: S.A, location: S.O, firstFamilyFile: S.I, medical: S.P });
      a = S.L === 'spouse' ? 'Adult (18+)' : 'Child (under 18)';
      var sp = S.B === 'employee' ? '2-year employee visa' : S.B === 'investor' ? '2-year investor visa' : 'Golden Visa';
      return { title: 'Family visa, ' + a.toLowerCase() + ', ' + (S.A === 'new' ? 'new' : 'renewal') + ' · sponsor: ' + sp, lines: e.lines, total: e.total, status: e.status };
    }
    if (S.v === 'newborn') {
      e = N.buildNewbornFeeSet({ sponsor: S.J, englishCopy: S.Y });
      a = S.J === 'employee' ? '2-year employee' : S.J === 'investor' ? '2-year investor' : 'Golden Visa';
      return { title: 'Newborn visa · ' + a + ' sponsor', lines: e.lines, total: e.total, status: e.status };
    }
    var cat = g.filter(function (x) { return x.id === S.ee; })[0];
    a = N.buildProFeeSet({ category: S.ee, education: S.el, mohreCat: S.ei, location: S.es, medical: S.er, iloe: S.ec, renewalTier: S.em, cancelLocation: S.eb });
    return { title: cat.name, lines: a.lines, total: a.total, status: a.status };
  }

  // one choice group: <fieldset> with buttons
  function choices(key, label, opts) {
    return '<fieldset><legend class="mb-2 text-12 font-bold uppercase tracking-wider text-muted">' + esc(label) + '</legend><div class="grid gap-2 sm:grid-cols-2">' +
      opts.map(function (o) {
        var on = String(S[key]) === String(o.value);
        return '<button type="button" data-k="' + key + '" data-v="' + esc(o.value) + '" aria-pressed="' + on + '" class="rounded-2xl border p-3.5 text-left transition-all duration-300 ' + (on ? 'border-transparent text-white shadow-lg' : 'border-line/70 bg-white text-ink hover:border-ink/30') + '"' + (on ? ' style="background:var(--a)"' : '') + '>' +
          '<span class="block text-15 font-bold leading-tight">' + esc(o.label) + '</span>' + (o.hint ? '<span class="mt-0.5 block text-12 ' + (on ? 'text-white/80' : 'text-muted') + '">' + esc(o.hint) + '</span>' : '') + '</button>';
      }).join('') + '</div></fieldset>';
  }
  function counter(key, label, hint, rm, addL) {
    var v = S[key];
    return '<div class="flex items-center justify-between gap-4 rounded-2xl border border-line/70 bg-white p-3.5"><div><p class="text-15 font-bold text-ink">' + esc(label) + '</p>' + (hint ? '<p class="text-12 text-muted">' + esc(hint) + '</p>' : '') + '</div>' +
      '<div class="flex items-center gap-3"><button type="button" data-n="' + key + '" data-d="-1"' + (v === 0 ? ' disabled' : '') + ' aria-label="' + esc(rm) + '" class="grid h-9 w-9 place-items-center rounded-full border border-line transition hover:border-ink/40 disabled:opacity-30"><span class="text-20 leading-none">-</span></button>' +
      '<span class="w-6 text-center font-display text-18 font-bold tabular-nums" aria-live="polite">' + v + '</span>' +
      '<button type="button" data-n="' + key + '" data-d="1"' + (v === 6 ? ' disabled' : '') + ' aria-label="' + esc(addL) + '" class="grid h-9 w-9 place-items-center rounded-full text-white transition hover:shadow-md disabled:opacity-30" style="background:var(--a)"><svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button></div></div>';
  }
  function tick(key, label) {
    return '<label class="flex cursor-pointer items-center gap-3 rounded-2xl border border-line/70 bg-white p-3.5 text-14 text-ink"><input type="checkbox" data-c="' + key + '"' + (S[key] ? ' checked' : '') + ' class="h-4 w-4 accent-[#a8102a]">' + esc(label) + '</label>';
  }
  var LOC = function () { return [{ value: 'inside', label: f('locations.insideUae') }, { value: 'outside', label: f('locations.outsideUae') }]; };
  var MED = function () { return [{ value: 'normal', label: f('family.normalMedical'), hint: f('family.normalMedicalHint') }, { value: 'vip', label: f('family.vipMedical'), hint: f('family.vipMedicalHint') }]; };
  function left() {
    var v = S.v, o = [];
    o.push(choices('v', f('controls.whichVisa'), [
      { value: 'property', label: f('categories.property'), hint: f('categories.propertyHint') }, { value: 'golden', label: f('categories.golden'), hint: f('categories.goldenHint') },
      { value: 'family', label: f('categories.family'), hint: f('categories.familyHint') }, { value: 'newborn', label: f('categories.newborn'), hint: f('categories.newbornHint') },
      { value: 'pro', label: f('categories.pro'), hint: f('categories.proHint') }]));
    var x = [];
    if (v === 'property') x.push(choices('j', f('property.propertyRoute'), [{ value: 'golden10', label: f('property.golden10'), hint: f('property.golden10Hint') }, { value: 'retirement5', label: f('property.retirement5'), hint: f('property.retirement5Hint') }, { value: 'investor2', label: f('property.investor2'), hint: f('property.investor2Hint') }]));
    if (v === 'golden') x.push(choices('N', f('golden.route'), [{ value: 'company', label: f('golden.companyOwner'), hint: f('golden.companyOwnerHint') }, { value: 'manager', label: f('golden.manager'), hint: f('golden.managerHint') }, { value: 'deposit', label: f('golden.deposit'), hint: f('golden.depositHint') }]));
    if (v === 'property' || v === 'golden') {
      x.push(choices('Q', f('family.medicalFitness'), MED()));
      var fm = '<div class="space-y-3"><p class="text-12 font-bold uppercase tracking-wider text-muted">' + esc(f('familyMembers.title')) + '</p>' +
        counter('C', f('familyMembers.adultDependants'), f('familyMembers.adultDependantsHint'), f('counter.removeOneAdult'), f('counter.addOneAdult')) +
        counter('F', f('familyMembers.childrenUnder18'), f('familyMembers.childrenUnder18Hint'), f('counter.removeOneChild'), f('counter.addOneChild'));
      if (v === 'property' && S.j === 'investor2' && (S.C > 0 || S.F > 0)) fm += choices('W', f('familyMembers.dependantsLocation'), LOC());
      if (S.C + S.F > 0) fm += tick('H', f('familyMembers.firstTimeSponsor'));
      if (v === 'property' && S.j === 'golden10') fm += tick('U', f('familyMembers.alreadyInside'));
      x.push(fm + '</div>');
    }
    if (v === 'family') {
      var fa = choices('B', f('family.sponsorVisaType'), [{ value: 'employee', label: f('family.employeeVisa'), hint: f('family.employeeVisaHint') }, { value: 'investor', label: f('family.investorVisa'), hint: f('family.investorVisaHint') }, { value: 'golden', label: f('family.goldenVisa'), hint: f('family.goldenVisaHint') }]) +
        choices('L', f('family.whoSponsoring'), [{ value: 'spouse', label: f('family.adults'), hint: f('family.adultsHint') }, { value: 'children', label: f('family.children'), hint: f('family.childrenBelow18Hint') }]) +
        choices('A', f('family.application'), [{ value: 'new', label: f('family.newVisa') }, { value: 'renewal', label: f('family.renewal') }]);
      if (S.A === 'new') fa += choices('O', f('family.memberLocation'), LOC()) + tick('I', f('family.firstTimeSponsoring'));
      if (S.L === 'spouse') fa += choices('P', f('family.medicalFitness'), MED()) + '<p class="rounded-xl bg-amber-50 p-3 text-13 leading-relaxed text-amber-900">' + esc(f('family.parentDepositNote')) + '</p>';
      x.push('<div class="space-y-6">' + fa + '</div>');
    }
    if (v === 'newborn') {
      x.push('<div class="space-y-6">' + choices('J', f('newborn.sponsorVisa'), [{ value: 'employee', label: f('family.employeeVisa') }, { value: 'investor', label: f('family.investorVisa') }, { value: 'golden', label: f('family.goldenVisa') }]) +
        choices('Y', f('newborn.birthCertificate'), [{ value: true, label: f('newborn.arabicEnglishCopies') }, { value: false, label: f('newborn.arabicCopyOnly') }]) +
        '<p class="rounded-xl bg-canvas/60 p-3 text-13 leading-relaxed text-muted">' + esc(f('newborn.deadlineNote')) + '</p></div>');
    }
    if (v === 'pro') {
      var g = L(N.proCategories), pr = choices('ee', f('pro.service'), g.map(function (e) { return { value: e.id, label: e.name, hint: L('From AED ' + loc(e.from)) }; }));
      var medP = [{ value: 'medical_normal', label: f('family.normalMedical') }, { value: 'medical_vip', label: f('family.vipMedical') }];
      var sal = [{ value: 'iloe_low', label: f('pro.salaryLow') }, { value: 'iloe_high', label: f('pro.salaryHigh') }];
      if (S.ee === 'new_visa') pr += choices('el', f('pro.educationLevel'), [{ value: 'offer_unskilled', label: f('pro.unskilled') }, { value: 'offer_ug', label: f('pro.ugDiploma') }, { value: 'offer_pg', label: f('pro.postgraduate') }, { value: 'offer_phd', label: f('pro.phd') }]) +
        choices('ei', f('pro.mohreCategory'), [{ value: 'labor_pay_cat1', label: f('pro.category1'), hint: f('pro.category1Hint') }, { value: 'labor_pay_cat2', label: f('pro.category2'), hint: f('pro.category2Hint') }, { value: 'labor_pay_cat3', label: f('pro.category3'), hint: f('pro.category3Hint') }]) +
        choices('es', f('pro.employeeLocation'), [{ value: 'entry_outside', label: f('locations.outsideUae') }, { value: 'entry_inside', label: f('locations.insideUae'), hint: f('pro.insideLocationHint') }]) +
        choices('er', f('pro.medical'), medP) + choices('ec', f('pro.monthlySalary'), sal);
      if (S.ee === 'renewal') pr += choices('em', f('pro.renewalMohreTier'), [{ value: 'renewal_sub_c2_sk', label: f('pro.cat2Skilled') }, { value: 'renewal_sub_c2_un', label: f('pro.cat2Unskilled') }, { value: 'renewal_sub_c3_sk', label: f('pro.cat3Skilled') }, { value: 'renewal_sub_c3_un', label: f('pro.cat3Unskilled') }]) +
        choices('er', f('pro.medical'), medP) + choices('ec', f('pro.monthlySalary'), sal);
      if (S.ee === 'cancellation') pr += choices('eb', f('pro.employeeLocationQuestion'), [{ value: 'imm_cancel_inside', label: f('locations.insideUae') }, { value: 'imm_cancel_outside', label: f('locations.outsideUae') }]);
      if (/^(relative|golden_wp|parttime)$/.test(S.ee)) { var c = g.filter(function (e) { return e.id === S.ee; })[0]; pr += '<p class="rounded-xl bg-canvas/60 p-3 text-13 leading-relaxed text-muted">' + esc(c && c.blurb || '') + '</p>'; }
      x.push('<div class="space-y-6">' + pr + '</div>');
    }
    return '<div class="space-y-8"><div>' + o.join('') + '</div><div class="gv-anim space-y-6" style="animation:gv-fade .4s ease-out both">' + x.join('') + '</div></div>';
  }
  var copied = false;
  function text(r) {
    return ['Brightlink fee estimate: ' + r.title].concat(r.lines.map(function (e) { return '- ' + e.label + ': AED ' + loc(e.amount); }), ['Total government and service-centre estimate: AED ' + loc(r.total), 'Brightlink service fee, VAT, attestation, insurance and authority changes are quoted separately.']).join('\n');
  }
  function right(r) {
    var h = STATUS[r.status] || STATUS.reference;
    return '<div class="lg:sticky lg:top-28 lg:self-start"><div class="overflow-hidden rounded-[28px] text-white shadow-2xl shadow-black/20" style="background:linear-gradient(135deg,var(--dk),var(--dk2))"><div class="p-6 sm:p-7">' +
      '<p class="text-12 font-bold uppercase tracking-[0.16em] text-white/55">' + esc(f('planningEstimate')) + '</p>' +
      '<p class="gv-anim mt-2 font-display text-[40px] font-bold leading-none tabular-nums sm:text-[46px]" style="color:var(--a2);animation:gv-fade .35s ease-out both">' + esc(L('AED ' + loc(r.total))) + '</p>' +
      '<p class="mt-2 text-14 text-white/70">' + esc(L(r.title)) + '</p>' +
      '<span class="mt-3 inline-block rounded-full px-3 py-1 text-12 font-semibold ' + h.cls + '">' + esc(f('status.' + h.key)) + '</span>' +
      '<ul class="mt-5 divide-y divide-white/10 border-t border-white/10 text-14">' + r.lines.map(function (e, i) {
        return '<li style="transition-delay:' + 60 * i + 'ms" class="flex items-start justify-between gap-4 py-2.5 transition-all duration-500 translate-x-0 opacity-100"><span class="text-white/80">' + esc(L(e.label)) + '</span><span class="shrink-0 font-semibold tabular-nums">' + loc(e.amount) + '</span></li>';
      }).join('') + '</ul>' +
      '<p class="mt-4 text-12 leading-relaxed text-white/55">' + esc(f('resultDisclaimer')) + '</p>' +
      '<a href="https://wa.me/971566556645?text=' + encodeURIComponent(text(r)) + '" target="_blank" rel="noopener noreferrer" class="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3.5 text-15 font-semibold text-white transition hover:bg-emerald-600"><svg viewBox="0 0 24 24" class="h-5 w-5" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.4-1.5-.9-.8-1.5-1.8-1.6-2.1-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5 2.5 1 3 .8 3.6.7.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.2-.3-.3-.6-.4zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z"/></svg>' + esc(f('getVerifiedQuotation')) + '</a>' +
      '<button type="button" data-copy="1" class="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 px-4 py-3 text-14 font-semibold text-white/85 transition hover:border-white/50 hover:text-white">' + esc(f(copied ? 'copied' : 'copyEstimate')) + '</button>' +
      '</div></div></div>';
  }
  var box = null, lastV = null;
  function draw() {
    var r = result();
    var y = scrollY;
    box.innerHTML = left() + right(r);
    if (lastV === S.v) box.querySelectorAll('.gv-anim').forEach(function (e) { if (!/text-\[40px\]/.test(e.className)) e.style.animation = 'none'; });
    lastV = S.v;
    scrollTo(0, y);
    box.__r = r;
  }
  function start() {
    // the calculator's part of the page: the section with the "Which visa?" choices
    var sec = [].filter.call(d.querySelectorAll('main section, section'), function (s) { return s.querySelector('fieldset button[aria-pressed]'); })[0];
    if (!sec) return;
    box = sec.querySelector('.shell') || sec;
    var wrap = sec.closest('[style*="--a"]'); if (!wrap) sec.style.cssText += ';--a:#a8102a;--a2:#f6c76b;--soft:#fdf1f3;--dk:#1a1112;--dk2:#3a0f1a';
    sec.setAttribute('data-vs-own', '');
    sec.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || !box.contains(b)) return;
      e.stopPropagation(); e.preventDefault();
      if (b.dataset.k) { var k = b.dataset.k, v = b.dataset.v; S[k] = v === 'true' ? true : v === 'false' ? false : v; if (k === 'v') { S.C = S.C; } draw(); return; }
      if (b.dataset.n) { var n = b.dataset.n; S[n] = Math.max(0, Math.min(6, S[n] + +b.dataset.d)); draw(); return; }
      if (b.dataset.copy) {
        try { navigator.clipboard.writeText(text(box.__r)).then(function () { copied = true; draw(); setTimeout(function () { copied = false; draw(); }, 1800); }); } catch (x) {}
      }
    });
    sec.addEventListener('change', function (e) { var c = e.target.closest('input[data-c]'); if (c) { S[c.dataset.c] = c.checked; draw(); } });
    fetch('/bl/calc/' + lang + '.json').then(function (r) { return r.json(); }).then(function (j) { M = j.m || {}; DICT = j.dict || {}; draw(); }).catch(function () {});
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
})();

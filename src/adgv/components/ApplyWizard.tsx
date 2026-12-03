'use client';
// Online application: service → applicant → family → documents → review & submit (the Abu Dhabi Golden Visa
// application design). Creates the client file and the account; the file then shows in the admin and the dashboard.
import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { DIAL } from '@/adgv/lib/dial';
import { Opt, T } from './T';
import { SITE, waLink } from '@/adgv/lib/site';
import { Icon } from './Icon';

export type ApplyService = { id: string; label: string; group: string; note?: string; price?: string; docs: string[]; family: boolean };

type Member = { relation: 'Spouse' | 'Child' | 'Parent'; name: string; adult: boolean };
/** what the website itself says about a visa or service (its page): requirements, documents, steps, notes, routes */
type Step = { t: string; d: string };
type DocGroup = { t: string; items: Step[] };
type Route = { name: string; tag?: string; fee?: string; conditions?: string[]; documents?: DocGroup[]; steps?: Step[] };
type VisaInfo = { title?: string; req?: { t: string; items: string[]; text: string }[]; docs?: string[]; steps?: Step[]; notes?: Step[]; routes?: Route[] };
type Flow = 'service' | 'req' | 'details' | 'family' | 'docs' | 'review';
const FLOW_LABEL: Record<Flow, string> = { service: 'Service', req: 'Requirements', details: 'Your details', family: 'Family', docs: 'Documents', review: 'Review & submit' };

/** the website page of a service: same address name, or the visa it is about */
function pageOf(s: ApplyService, data: Record<string, VisaInfo>): string | null {
  const keys = Object.keys(data);
  const slug = s.id.toLowerCase();
  const bySlug = keys.find((k) => k.split('/').pop() === slug);
  if (bySlug) return bySlug;
  const l = `${s.label} ${s.id}`.toLowerCase();
  const gv = (k: string) => keys.find((x) => x.endsWith(k)) || null;
  if (/golden|gv-|10-year/.test(l)) {
    if (/abu dhabi|abu-dhabi/.test(l)) return gv('/abu-dhabi-golden-visa');
    if (/\brak\b|ras al/.test(l)) return gv('/rak-golden-visa');
    if (/dependent|dependant|family visa|family-visa|spouse|newborn/.test(l)) return gv('/family-visa');
  if (/retire/.test(l)) return gv('/five-year-retirement-visa');
    return gv('/dubai-golden-visa');
  }
  if (/retire/.test(l)) return gv('/five-year-retirement-visa');
  if (/property investor|2-year property|investor visa \(property/.test(l)) return gv('/property-investor-visa');
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const byTitle = keys.find((k) => data[k].title && norm(data[k].title!) === norm(s.label));
  if (byTitle) return byTitle;
  // most words in common with the page address
  const words = norm(s.label).split(' ').filter((w) => w.length > 3);
  let best: string | null = null, score = 1;
  for (const k of keys) { const n = words.filter((w) => k.includes(w)).length; if (n > score) { score = n; best = k; } }
  return best;
}
const GROUP_ICON: Record<string, string> = { 'Company formation': 'briefcase', 'Visas & PRO services': 'plane', 'Banking, tax & compliance': 'doc', 'Property & support': 'home', 'Tourist visas': 'plane', 'Transit visas': 'plane', 'Golden Visa': 'star', 'Family & residency': 'family', Visas: 'plane', Employment: 'briefcase', 'Employment visas & permits': 'briefcase', 'Property & documents': 'home', 'Visa services': 'shield', 'Attestation & legalisation': 'doc', 'Property & business': 'home', 'Other services': 'globe', 'Wills & estate planning': 'heart' };
const MAX = 15 * 1024 * 1024;
const SVC_ICON: Record<string, string> = {
  'gv-property': 'home', 'gv-investor': 'briefcase', 'gv-entrepreneur': 'rocket', 'gv-professional': 'user', 'gv-talent': 'spark', 'gv-student': 'cap', 'gv-other': 'heart', 'golden-visa': 'star',
  'gv-family': 'family', 'gv-renewal': 'shield', newborn: 'baby', retirement: 'heart', 'virtual-work': 'plane', 'investor-visa': 'briefcase', 'maid-visa': 'home', 'tourist-visa': 'plane',
  employment: 'briefcase', iloe: 'shield', valuation: 'coins', cancellation: 'close', 'emirates-id': 'user', medical: 'stetho', 'visa-check': 'check',
};

export function ApplyWizard({ services, me = null, base = '/portal' }: { services: ApplyService[]; me?: { name: string; email: string; phone: string } | null; base?: string }) {
  const APPLY_SERVICES = services;
  const applyService = (id?: string | null) => services.find((x) => x.id === id || x.label === id) ?? null;
  const portalHome = () => `${base}/`;
  const portalLogin = () => `${base}/login`;
  const [step, setStep] = useState(0);
  const [svc, setSvc] = useState<ApplyService | null>(null);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const [d, setD] = useState({ name: '', phone: '', contact: '', email: '', nationality: '', where: 'in' as 'in' | 'out', visa: '', notes: '', pkg: 'normal' as 'normal' | 'vip', consent: false });
  const [fam, setFam] = useState<Member[]>([]);
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [extra, setExtra] = useState<File[]>([]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ ref: string; link: string; account?: string } | null>(null);
  // New clients choose a password here: the account is created with the application and they go straight to their dashboard.
  const [pw, setPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [pw2, setPw2] = useState('');
  // The email already has an account: one password field (the account's own password) instead of creating one.
  const [existing, setExisting] = useState(false);
  // the website's own information for every visa (in the visitor's language)
  const [info, setInfo] = useState<Record<string, VisaInfo>>({});
  const [route, setRoute] = useState('');
  useEffect(() => {
    const lang = (document.documentElement.lang || 'en').slice(0, 2);
    const get = (l: string) => fetch(`/bl/apply/${l}.json`).then((r) => (r.ok ? r.json() : Promise.reject()));
    get(lang).catch(() => get('en')).then(setInfo).catch(() => {});
  }, []);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('service');
    const s = applyService(id);
    if (s) { setSvc(s); setStep(1); }
    const r = new URLSearchParams(window.location.search).get('route');
    if (r) setRoute(r);
    if (me) setD((x) => ({ ...x, name: x.name || me.name, email: x.email || me.email, phone: x.phone || me.phone }));
  }, []);

  const set = (k: keyof typeof d) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setD({ ...d, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value });

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const m = new Map<string, ApplyService[]>();
    for (const s of APPLY_SERVICES) if (!needle || `${s.label} ${s.group}`.toLowerCase().includes(needle)) m.set(s.group, [...(m.get(s.group) || []), s]);
    return [...m.entries()];
  }, [q]);

  const allGroups = useMemo(() => [...new Set(APPLY_SERVICES.map((x) => x.group))], []);
  const famOn = !!svc?.family;
  const page = svc ? pageOf(svc, info) : null;
  const vi: VisaInfo | null = page ? info[page] : null;
  const routes = vi?.routes || [];
  const rt = routes.find((r) => r.name === route) || null;
  const hasReq = !!(vi && (routes.length || vi.req?.length || vi.notes?.length));
  const flow: Flow[] = ['service', ...(hasReq ? (['req'] as Flow[]) : []), 'details', ...(famOn ? (['family'] as Flow[]) : []), 'docs', 'review'];
  const cur: Flow = flow[Math.min(step, flow.length - 1)];
  const last = flow.length - 1;
  // documents of this visa as the website lists them (the route's own list when it has routes)
  const docGroups: DocGroup[] = rt?.documents?.length ? rt.documents : vi?.docs?.length ? [{ t: '', items: vi.docs.map((t) => ({ t, d: '' })) }] : svc ? [{ t: '', items: svc.docs.map((t) => ({ t, d: '' })) }] : [];
  const procSteps: Step[] = rt?.steps?.length ? rt.steps : vi?.steps || [];

  function next() {
    setErr('');
    if (cur === 'service' && !svc) return setErr('Choose a service to continue.');
    if (cur === 'req' && routes.length && !rt) return setErr('Choose the route that fits you.');
    if (cur === 'details') {
      if (d.name.trim().length < 2) return setErr('Please add your full name as in your passport.');
      if (d.phone.replace(/\D/g, '').length < 7) return setErr('Please add your WhatsApp number with the country code.');
      if (d.email && !/^\S+@\S+\.\S+$/.test(d.email)) return setErr('Please check your email address.');
      if (!me) {
        if (!d.email) return setErr('Please add your email: it is your login for the client dashboard.');
        if (existing ? !pw : pw.length < 8) return setErr(existing ? 'Please enter the password of your account.' : 'Please choose a password of at least 8 characters.');
        if (!existing && pw !== pw2) return setErr('The two passwords do not match.');
      }
    }
    if (cur === 'family' && fam.some((m) => !m.name.trim())) return setErr('Add a name for each family member, or remove the empty row.');
    setStep((x) => Math.min(last, x + 1));
    window.scrollTo({ top: (document.getElementById('apply-top')?.getBoundingClientRect().top ?? 0) + window.scrollY - 110, behavior: 'smooth' });
  }
  function back() { setErr(''); setStep((x) => Math.max(0, x - 1)); }

  function pick(key: string, f: File | null) {
    if (f && f.size > MAX) { setErr(`${f.name} is larger than 15 MB.`); return; }
    setErr('');
    setFiles((x) => ({ ...x, [key]: f }));
  }

  async function submit() {
    if (!svc) return;
    if (!d.consent) return setErr('Please confirm the details are correct and agree to be contacted.');
    setErr(''); setBusy(true);
    const fd = new FormData();
    fd.set('service', rt ? `${svc.label} (${rt.name})` : svc.label);
    fd.set('fullName', d.name); fd.set('phone', d.phone); fd.set('email', d.email); fd.set('nationality', d.nationality);
    fd.set('familyMembers', String(fam.length));
    const extraInfo = [rt && `Route: ${rt.name}`, d.where === 'in' ? 'Inside the UAE' : 'Outside the UAE', d.visa && `Current visa: ${d.visa}`, d.contact && `Contact number: ${d.contact}`, d.pkg === 'vip' && 'VIP service', fam.length && `Family: ${fam.map((m) => `${m.relation} ${m.name}${m.relation === 'Child' ? (m.adult ? ' (18+)' : ' (under 18)') : ''}`).join(', ')}`, d.notes].filter(Boolean).join('\n');
    fd.set('notes', extraInfo);
    if (!me && pw) fd.set('password', pw);
    fd.set('consent', 'true');
    for (const f of [...Object.values(files).filter((x): x is File => !!x), ...extra]) fd.append('files', f);
    try {
      // The server can be busy for a moment (for example while it restarts): try again up to 3 times.
      let r: Response | null = null, j: { ok?: boolean; error?: string; code?: string; refNo?: string; id?: string } = {};
      for (let i = 0; i < 6; i++) {
        try {
          r = await fetch('/api/apply', { method: 'POST', body: fd });
          j = await r.json().catch(() => ({}));
          if (r.ok || (r.status >= 400 && r.status < 500)) break;
        } catch { r = null; }
        if (i === 1) setErr('The server is updating for a moment. Sending again…');
        await new Promise((res) => setTimeout(res, 3000 * (i + 1)));
      }
      if (!r) throw new Error('We could not reach the server. Please check your internet and press Submit again.');
      // Account already there with another password: back to the details step to enter the account's password.
      if (r.status === 400 && /already exists/i.test(j.error || '')) { setExisting(true); setPw(''); setPw2(''); setStep(1); window.scrollTo({ top: 0, behavior: 'smooth' }); throw new Error(j.error || 'Please enter the password of your account.'); }
      if (!r.ok || !j.ok) throw new Error(j.error || 'We could not submit your application just now. Please press Submit again in a minute, or send it on WhatsApp.');
      setErr('');
      setDone({ ref: j.refNo ?? '', link: portalHome(), account: me ? 'signed-in' : 'created' });
      // Account created (or the right password for an existing one): open the dashboard right away.
    } catch (e) {
      setErr((e as Error).message);
    } finally { setBusy(false); }
  }

  const waText = `Online application\nService: ${svc?.label ?? ''}\nName: ${d.name}\nWhatsApp: ${d.phone}\n${d.where === 'in' ? 'Inside the UAE' : 'Outside the UAE'}${fam.length ? `\nFamily: ${fam.map((m) => `${m.relation} ${m.name}`).join(', ')}` : ''}${done ? `\nReference: ${done.ref}` : ''}`;

  if (done) {
    return (
      <div className="apply-done wstep" role="status">
        <span className="ad-ic"><Icon name="check" size={30} /></span>
        <p className="eyebrow"><T>{"Application received"}</T></p>
        <h2>Thank you, {d.name.split(' ')[0]}. Your reference is {done.ref}.</h2>
        {(done.account === 'created' || done.account === 'signed-in') && <p className="signed-in-note" style={{ justifyContent: 'center' }}><Icon name="check" size={18} /> <span><T>{"Your account is ready and you are signed in."}</T></span></p>}
        {done.account === 'exists' && <p className="notice" style={{ textAlign: 'start' }}><T>{"You already have an account with this email, so we did not create a new one. Your application is added to that account: sign in with your existing password to see it."}</T> <a href={portalLogin()}><T>{"Sign in"}</T></a></p>}
        <p className="lead">Your advisor checks your file and sends the written quote on WhatsApp{d.email ? ' and by email' : ''}. Follow every step, upload documents and message us in your client dashboard.</p>
        <div className="wa-optin">
          <p><b><T>{"Get every update on WhatsApp"}</T></b><br /><T>{"Tap below and press Send in WhatsApp. Your welcome message, quote and payment link then arrive in the same chat."}</T></p>
          <a className="btn btn-wa" href={waLink(`Hello, this is ${d.name} (${done.ref}). Please send my application updates here.`)} target="_blank" rel="noopener"><Icon name="wa" size={18} /> <T>{"Get my updates on WhatsApp"}</T></a>
        </div>
        <div className="row-actions" style={{ justifyContent: 'center' }}>
          <a className="btn btn-red" href={done.account === 'created' || done.account === 'signed-in' ? portalHome() : done.account === 'exists' ? `${portalLogin()}?email=${encodeURIComponent(d.email)}` : done.link}><T>{"Open my client dashboard"}</T> <Icon name="arrow" size={18} /></a>
          <a className="btn btn-glass" href={waLink(waText)} target="_blank" rel="noopener"><Icon name="wa" size={18} /> WhatsApp {SITE.whatsappDisplay}</a>
        </div>
      </div>
    );
  }

  return (
    <div className="apply" id="apply-top">
      <div className="aw-progress" aria-hidden="true"><span style={{ width: `${(step / last) * 100}%` }} /></div>
      <ol className="apply-steps" aria-label="Application steps">
        {flow.map((f, i) => (
          <li key={f} className={i === step ? 'on' : i < step ? 'done' : ''}><span>{i < step ? <Icon name="check" size={14} /> : i + 1}</span><T>{FLOW_LABEL[f]}</T></li>
        ))}
      </ol>

      <div className="apply-body">
        <div className="apply-main panel glass">
          {cur === 'service' && (
            <div className="wstep">
              <div className="aw-head">
                <div><h3><T>{"Which visa or service do you need?"}</T></h3><p className="muted"><T>{"Pick one. You can add family members in a later step."}</T></p></div>
                <label className="aw-search"><Icon name="search" size={17} /><input type="search" placeholder="Search services" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search services" /></label>
              </div>
              <div className="aw-cats" role="tablist" aria-label="Service categories">
                {['All', ...allGroups].map((g) => (
                  <button key={g} type="button" role="tab" aria-selected={cat === g} onClick={() => setCat(g)}>{g}</button>
                ))}
              </div>
              {groups.filter(([g]) => cat === 'All' || cat === g).map(([g, items]) => (
                <div key={g} className="apply-group">
                  <p className="aw-gt"><Icon name={GROUP_ICON[g] || 'star'} size={15} /> {g}</p>
                  <div className="aw-grid">
                    {items.map((s) => (
                      <button key={s.id} type="button" className="aw-card" aria-pressed={svc?.id === s.id} onClick={() => { setSvc(s); setRoute(''); setFiles({}); setErr(''); }}>
                        <span className="aw-ic"><Icon name={SVC_ICON[s.id] || GROUP_ICON[s.group] || 'doc'} size={20} /></span>
                        <span className="aw-tx"><b>{s.label.replace(/^Golden Visa: (.)/, (_, c: string) => c.toUpperCase())}</b><small>{s.note || (s.price ? `From ${s.price}` : s.family ? 'Family can be added' : 'Quote before you pay')}</small></span>
                        <span className="aw-ok" aria-hidden="true"><Icon name="check" size={14} /></span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {cur === 'req' && vi && (
            <div className="wstep">
              <h3>{vi.title || svc?.label}</h3>
              {routes.length > 0 && (
                <>
                  <p className="muted" style={{ margin: '6px 0 14px' }}><T>{"Which route fits you? The conditions, documents and steps below follow your choice."}</T></p>
                  <div className="aw-grid aw-routes">
                    {routes.map((r) => (
                      <button key={r.name} type="button" className="aw-card" aria-pressed={route === r.name} onClick={() => { setRoute(r.name); setFiles({}); setErr(''); }}>
                        <span className="aw-ic"><Icon name="star" size={20} /></span>
                        <span className="aw-tx"><b>{r.name}</b><small>{[r.tag, r.fee].filter(Boolean).join(' · ')}</small></span>
                        <span className="aw-ok" aria-hidden="true"><Icon name="check" size={14} /></span>
                      </button>
                    ))}
                  </div>
                  {rt?.conditions?.length ? (
                    <div className="vi-box">
                      <p className="vi-h"><T>{"Conditions"}</T></p>
                      <ul className="vi-list">{rt.conditions.map((c) => <li key={c}><Icon name="check" size={15} /> <span>{c}</span></li>)}</ul>
                    </div>
                  ) : null}
                </>
              )}
              {!routes.length && vi.req?.length ? (
                <>
                  <p className="muted" style={{ margin: '6px 0 14px' }}><T>{"Requirements & eligibility"}</T></p>
                  <div className="vi-cards">
                    {vi.req.map((c, i) => (
                      <div key={c.t + i} className="vi-box">
                        <p className="vi-h"><span className="vi-n">{String(i + 1).padStart(2, '0')}</span> {c.t}</p>
                        {c.items.length ? <ul className="vi-list">{c.items.map((x) => <li key={x}><Icon name="check" size={15} /> <span>{x}</span></li>)}</ul> : <p className="small muted">{c.text}</p>}
                      </div>
                    ))}
                  </div>
                </>
              ) : null}
              {vi.notes?.length ? (
                <div className="vi-box vi-notes">
                  <p className="vi-h"><T>{"Before you proceed"}</T></p>
                  <ul className="vi-list">{vi.notes.map((n) => <li key={n.t}><Icon name="shield" size={15} /> <span><b>{n.t}.</b> {n.d}</span></li>)}</ul>
                </div>
              ) : null}
            </div>
          )}

          {cur === 'details' && (
            <div className="wstep">
              <h3><T>{"Your details"}</T></h3>
              {me ? (
                <div className="signed-in-note" role="status">
                  <Icon name="check" size={18} />
                  <div><b>You are already signed in as {me.name || me.email}.</b><span><T>{"No account needed: this application is added to your client dashboard. Check the details below and continue."}</T></span></div>
                </div>
              ) : <p className="muted" style={{ margin: '6px 0 16px' }}><T>{"As written in your passport. We use WhatsApp for updates."}</T></p>}
              <div className="form ap-details">
                <div className="field"><label htmlFor="ap-name"><T>{"Full name"}</T></label><input id="ap-name" autoComplete="name" value={d.name} onChange={set('name')} /></div>
                <div className="field"><label htmlFor="ap-phone"><T>{"WhatsApp number"}</T></label><input id="ap-phone" type="tel" autoComplete="tel" placeholder="+971 50 123 4567" value={d.phone} onChange={set('phone')} />{(() => { const c = dialCountry(d.phone); return d.phone.replace(/\D/g, '').length >= 3 ? <small className={`help ${c ? '' : 'err-t'}`}>{c ? <>Country: <b>{c}</b>. Please check this is right, we send your updates to this WhatsApp.</> : 'Start with + and your country code, e.g. +971 for the UAE, +92 for Pakistan.'}</small> : null; })()}</div>
                <div className="field"><label htmlFor="ap-contact"><T>{"Contact number"}</T> <small className="muted">(<T>{"optional"}</T>)</small></label><input id="ap-contact" type="tel" autoComplete="tel-national" placeholder="If different from WhatsApp" value={d.contact} onChange={set('contact')} /></div>
                <div className="field"><label htmlFor="ap-email"><T>{"Email"}</T>{!me && ' *'}</label><input id="ap-email" type="email" autoComplete="email" value={d.email} onChange={set('email')} readOnly={!!me} required={!me} /></div>
                <div className="field"><label htmlFor="ap-nat"><T>{"Nationality"}</T></label><input id="ap-nat" autoComplete="country-name" value={d.nationality} onChange={set('nationality')} /></div>
                <div className="field">
                  <span className="lbl"><T>{"Where are you now?"}</T></span>
                  <div className="seg" role="radiogroup" aria-label="Where are you now?">
                    <button type="button" role="radio" aria-checked={d.where === 'in'} onClick={() => setD({ ...d, where: 'in' })}><Icon name="pin" size={16} /> <T>{"Inside the UAE"}</T></button>
                    <button type="button" role="radio" aria-checked={d.where === 'out'} onClick={() => setD({ ...d, where: 'out' })}><Icon name="plane" size={16} /> <T>{"Outside the UAE"}</T></button>
                  </div>
                </div>
                <div className="field"><label htmlFor="ap-visa"><T>{"Current UAE visa (if any)"}</T></label>
                  <select id="ap-visa" value={d.visa} onChange={set('visa')}>
                    <Opt value="">{"None / not in the UAE"}</Opt><Opt>{"Visit or tourist visa"}</Opt><Opt>{"Employment visa"}</Opt><Opt>{"Investor or partner visa"}</Opt><Opt>{"Family visa"}</Opt><Opt>{"Golden Visa"}</Opt><Opt>{"Other"}</Opt>
                  </select>
                </div>
                <div className="field"><label htmlFor="ap-notes"><T>{"Anything we should know?"}</T></label><input id="ap-notes" value={d.notes} onChange={set('notes')} placeholder="e.g. property value, deadline" /></div>
                {!me && (
                  <section className="acct-box full" aria-labelledby="acct-h">
                    <div className="acct-head">
                      <span className="acct-ic"><Icon name="lock" size={20} /></span>
                      <div>
                        <h4 id="acct-h">{existing ? <T>{"Sign in to your account"}</T> : <T>{"Create your client account"}</T>}</h4>
                        <p>{existing ? <T>{"This email already has an account. Enter its password and your application goes straight into your dashboard."}</T> : <T>{"Your email above is your login. Choose a password to follow your file, upload documents, message your advisor and pay online."}</T>}</p>
                      </div>
                    </div>
                    <div className="acct-grid">
                      <div className="field">
                        <label htmlFor="ap-pw">{existing ? <T>{"Your password"}</T> : <T>{"Create password"}</T>} *</label>
                        <div className="pw-wrap">
                          <input id="ap-pw" type={showPw ? 'text' : 'password'} autoComplete={existing ? 'current-password' : 'new-password'} minLength={existing ? undefined : 8} value={pw} onChange={(e) => setPw(e.target.value)} aria-describedby="ap-pw-help" placeholder="••••••••" />
                          <button type="button" className="pw-eye" onClick={() => setShowPw((x) => !x)} aria-label={showPw ? 'Hide password' : 'Show password'} aria-pressed={showPw}><Icon name={showPw ? 'eyeoff' : 'eye'} size={18} /></button>
                        </div>
                      </div>
                      {!existing && <div className="field">
                        <label htmlFor="ap-pw2"><T>{"Confirm password"}</T> *</label>
                        <div className="pw-wrap">
                          <input id="ap-pw2" type={showPw ? 'text' : 'password'} autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder="••••••••" />
                        </div>
                      </div>}
                    </div>
                    {existing ? <p className="acct-foot" id="ap-pw-help"><a href={portalLogin().replace(/login\/?$/, 'forgot/')}><T>{"Forgot password?"}</T></a> · <button type="button" className="linkish" onClick={() => { setExisting(false); setPw(''); setErr(''); }}><T>{"Use another email"}</T></button></p> : <ul className="pw-rules" id="ap-pw-help">
                      <li className={pw.length >= 8 ? 'ok' : ''}><Icon name="check" size={14} /> <T>{"At least 8 characters"}</T></li>
                      <li className={pw && pw === pw2 ? 'ok' : ''}><Icon name="check" size={14} /> <T>{"Both passwords match"}</T></li>
                    </ul>}
                    <p className="acct-foot"><T>{"Already have an account?"}</T> <a href={portalLogin()}><T>{"Sign in first"}</T></a> <T>{"and your details are filled in for you."}</T></p>
                  </section>
                )}
              </div>
            </div>
          )}

          {cur === 'family' && (
            <div className="wstep">
              <h3><T>{"Who is joining you?"}</T></h3>
              <p className="muted" style={{ margin: '6px 0 16px' }}><T>{"Spouse, children of any age and parents. Children under 18 do not need a medical test. You can skip this step."}</T></p>
              <div className="fam-list">
                {fam.map((m, i) => (
                  <div className="fam-row" key={i}>
                    <select aria-label="Relation" value={m.relation} onChange={(e) => setFam(fam.map((x, k) => (k === i ? { ...x, relation: e.target.value as Member['relation'], adult: e.target.value === 'Child' ? x.adult : true } : x)))}>
                      <Opt>{"Spouse"}</Opt><Opt>{"Child"}</Opt><Opt>{"Parent"}</Opt>
                    </select>
                    <input aria-label="Full name" placeholder="Full name" value={m.name} onChange={(e) => setFam(fam.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} />
                    {m.relation === 'Child' ? (
                      <select aria-label="Age" value={m.adult ? 'a' : 'k'} onChange={(e) => setFam(fam.map((x, k) => (k === i ? { ...x, adult: e.target.value === 'a' } : x)))}>
                        <Opt value="k">{"Under 18"}</Opt><Opt value="a">{"18 or over"}</Opt>
                      </select>
                    ) : <span className="fam-tag"><T>{"Adult"}</T></span>}
                    <button type="button" className="fam-x" aria-label="Remove" onClick={() => setFam(fam.filter((_, k) => k !== i))}><Icon name="close" size={16} /></button>
                  </div>
                ))}
              </div>
              <div className="row-actions">
                {(['Spouse', 'Child', 'Parent'] as const).map((r) => (
                  <button key={r} type="button" className="btn btn-glass btn-sm" onClick={() => setFam([...fam, { relation: r, name: '', adult: r !== 'Child' }])}>+ Add {r.toLowerCase()}</button>
                ))}
              </div>
            </div>
          )}

          {cur === 'docs' && svc && (
            <div className="wstep">
              <h3><T>{"Upload your documents"}</T></h3>
              <p className="muted" style={{ margin: '6px 0 16px' }}>Photos or PDFs up to 15 MB each. Missing something? Submit anyway and add it later in your client dashboard.</p>
              <div className="doc-list">
                {docGroups.map((g, gi) => (
                  <div key={g.t + gi} className="doc-group">
                    {g.t && <p className="vi-h">{g.t}</p>}
                    {g.items.map(({ t: label, d: hint }) => (
                      <label key={label} className={`doc-up${files[label] ? ' ok' : ''}`}>
                        <span className="di"><Icon name={files[label] ? 'check' : 'doc'} size={18} /></span>
                        <span className="dt"><b>{label}</b><small>{files[label]?.name ?? (hint || 'Tap to choose a file')}</small></span>
                        <input type="file" accept="image/*,.pdf,.doc,.docx" onChange={(e) => pick(label, e.target.files?.[0] ?? null)} />
                      </label>
                    ))}
                  </div>
                ))}
                <label className="doc-up">
                  <span className="di"><Icon name="folder" size={18} /></span>
                  <span className="dt"><b><T>{"Other documents"}</T></b><small>{extra.length ? `${extra.length} file(s) chosen` : 'Optional, several files allowed'}</small></span>
                  <input type="file" multiple accept="image/*,.pdf,.doc,.docx" onChange={(e) => { const fl = [...(e.target.files || [])].filter((f) => f.size <= MAX).slice(0, 8); setExtra(fl); }} />
                </label>
              </div>
            </div>
          )}

          {cur === 'review' && svc && (
            <div className="wstep">
              <h3><T>{"Review and submit"}</T></h3>
              <dl className="review">
                <div><dt><T>{"Service"}</T></dt><dd>{svc.label}</dd></div>
                {rt && <div><dt><T>{"Route"}</T></dt><dd>{rt.name}{rt.fee ? ` · ${rt.fee}` : ''}</dd></div>}
                <div><dt><T>{"Applicant"}</T></dt><dd>{d.name} · {d.phone}{d.contact ? ` · ${d.contact}` : ''}{d.email ? ` · ${d.email}` : ''}</dd></div>
                <div><dt><T>{"Location"}</T></dt><dd>{d.where === 'in' ? 'Inside the UAE' : 'Outside the UAE'}{d.visa ? ` · ${d.visa}` : ''}</dd></div>
                {famOn && <div><dt><T>{"Family"}</T></dt><dd>{fam.length ? fam.map((m) => `${m.relation}: ${m.name}`).join(', ') : 'None'}</dd></div>}
                <div><dt><T>{"Documents"}</T></dt><dd>{Object.values(files).filter(Boolean).length + extra.length} file(s)</dd></div>
              </dl>
              {procSteps.length > 0 && (
                <div className="vi-box" style={{ marginTop: 18 }}>
                  <p className="vi-h"><T>{"What happens next"}</T></p>
                  <ol className="vi-steps">{procSteps.map((x, i) => <li key={x.t + i}><span>{i + 1}</span><div><b>{x.t}</b>{x.d && <small>{x.d}</small>}</div></li>)}</ol>
                </div>
              )}
              {false && (
                <>
                  <span className="lbl" style={{ marginTop: 18, display: 'block' }}><T>{"Service speed"}</T></span>
                  <div className="seg" role="radiogroup" aria-label="Service speed">
                    <button type="button" role="radio" aria-checked={d.pkg === 'normal'} onClick={() => setD({ ...d, pkg: 'normal' })}><T>{"Standard · 7–14 working days"}</T></button>
                    <button type="button" role="radio" aria-checked={d.pkg === 'vip'} onClick={() => setD({ ...d, pkg: 'vip' })}><Icon name="crown" size={16} /> <T>{"VIP · 4–5 working days"}</T></button>
                  </div>
                </>
              )}
              <label className="check" style={{ marginTop: 18 }}><input type="checkbox" checked={d.consent} onChange={set('consent')} /> <T>{"The details are correct and I agree to be contacted on WhatsApp, phone or email about this application."}</T></label>
            </div>
          )}

          {err && <p className="err" role="alert" style={{ marginTop: 14 }}>{err}</p>}
          <div className="apply-nav">
            {step > 0 && <button type="button" className="btn btn-glass" onClick={back}><T>{"Back"}</T></button>}
            {step < last ? (
              <button type="button" className="btn btn-red" onClick={next}>{cur === 'family' && !fam.length ? 'Skip' : 'Continue'} <Icon name="arrow" size={18} /></button>
            ) : (
              <button type="button" className="btn btn-red" onClick={submit} disabled={busy}>{busy ? 'Submitting…' : 'Submit application'} <Icon name="arrow" size={18} /></button>
            )}
          </div>
        </div>

        <aside className="apply-side panel glass" aria-label="Summary">
          <p className="eyebrow"><T>{"Your application"}</T></p>
          <h4>{svc?.label ?? 'Choose a service'}</h4>
          <p className="small muted" style={{ marginTop: 8 }}>{svc ? (svc.price ? `From ${svc.price}. ` : '') + 'Government fees depend on your case. Your advisor sends an itemised quote before you pay.' : 'Pick a service to see what you need.'}</p>
          {rt && <p className="small" style={{ marginTop: 6 }}><b>{rt.name}</b>{rt.fee ? ` · ${rt.fee}` : ''}</p>}
          {procSteps.length > 0 && (
            <div className="vi-side">
              <p className="eyebrow" style={{ marginTop: 14 }}><T>{"Your visa procedure"}</T></p>
              <ol className="vi-steps vi-steps-sm">{procSteps.map((x, i) => <li key={x.t + i}><span>{i + 1}</span><div><b>{x.t}</b></div></li>)}</ol>
            </div>
          )}
          <ul className="side-points">
            <li><Icon name="check" size={16} /> <T>{"Free review before you pay"}</T></li>
            <li><Icon name="shield" size={16} /> <T>{"Documents stored privately"}</T></li>
            <li><Icon name="wa" size={16} /> <T>{"Updates on WhatsApp"}</T></li>
          </ul>
          <a className="btn btn-glass btn-sm" style={{ width: '100%' }} href={waLink(waText)} target="_blank" rel="noopener"><Icon name="wa" size={16} /> <T>{"Prefer WhatsApp?"}</T></a>
        </aside>
      </div>
    </div>
  );
}

/** Country of a phone number from its dial code (common ones), so a wrong code (e.g. +91 instead of +92) is easy to spot. */

function dialCountry(p: string): string {
  const t = p.trim();
  if (!t.startsWith('+') && !t.startsWith('00')) return '';
  const d = t.replace(/\D/g, '').replace(/^00/, '');
  const hit = DIAL.filter(([c]) => d.startsWith(c)).sort((a, b) => b[0].length - a[0].length)[0];
  return hit ? `${hit[1]} (+${hit[0]})` : '';
}


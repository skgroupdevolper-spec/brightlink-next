// The website's own API (the same requests and answers as the old brightlink.ae server), on top of the
// shared tables: applications, documents, messages and payments are the ones the admin, WhatsApp and the
// client dashboard use. The website's pages and scripts are unchanged and keep calling these addresses.
import crypto from 'crypto';
import type { Application, Document, Message, Payment } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getSession, startSession, isStaff, hashPassword, checkPassword } from '@/lib/auth';
import { writeStored, readStored } from '@/lib/upload';
import { notifyAdmin, rowsTable, sendMail, escapeHtml } from '@/lib/mail';
import { ensureToken, setStage, stepsFor, currentStageId, stageDatesOf, stageStatusOf, decisionOf } from '@/lib/portal/files';
import { notifyClient, notifyTeam } from '@/lib/portal/notify';
import { magicOk, vsOf, type VsMeta, visaLabel } from '@/lib/vs/apps';
import { SITE_URL } from '@/lib/vs/site';
import { getPrices } from '@/lib/dvp/prices';
import { websiteQuote } from '@/lib/dvp/website-quote';
import { applicationLead } from '@/lib/dvp/app-lead';
import { rateLimit, clientIp } from '@/lib/api';

export const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } });
export const notFound = () => new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } });

/** 60 requests per visitor and minute, as before */
export const throttled = (req: Request) => !rateLimit('dvp:' + clientIp(req), 60, 60_000);

export async function readBody(req: Request): Promise<Record<string, any> | null | 'too-large'> {
  try {
    const t = await req.text();
    if (t.length > 2 * 1024 * 1024) return 'too-large';
    if (!t) return {};
    const v = JSON.parse(t);
    return v && typeof v === 'object' ? v : null;
  } catch {
    return null;
  }
}

const clean = (v: unknown, n: number) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n);
const cleanMulti = (v: unknown, n: number) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').trim().slice(0, n);
const normEmail = (v: unknown) => String(v || '').trim().toLowerCase().slice(0, 160);

/* ---------- documents ---------- */
export const DOC_FIELDS: Record<string, string> = {
  'doc-passport': 'Passport scan',
  'doc-photo': 'Passport-style photo',
  'doc-ticket': 'Flight booking',
  'doc-hotel': 'Hotel reservation',
};
const DOC_LABELS = new Set(Object.values(DOC_FIELDS));
const DOC_EXTS: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' };
const MAX_DOC_SIZE = 5 * 1024 * 1024;
const MAX_DOC_FILES = 8;
export const REF_RE = /^BL-[0-9A-F]{6}$/;
const STORED_RE = /^[a-f0-9]{16}\.(jpg|jpeg|png|webp|pdf)$/;
const stagingPath = (ref: string, stored: string) => `private/dvp-staging/${ref}/${stored}`;

type Saved = { label: string; name: string; stored: string; size: number; mime: string };
/** Checks and stores the files of a multipart form (doc-passport, doc-photo, doc-ticket, doc-hotel) */
async function saveDocFiles(fd: FormData, ref: string): Promise<{ error: string; file?: string } | { files: Saved[] }> {
  const list: { label: string; f: File }[] = [];
  for (const [field, label] of Object.entries(DOC_FIELDS)) {
    for (const v of fd.getAll(field)) if (typeof v === 'object' && v && 'arrayBuffer' in v) list.push({ label, f: v as File });
  }
  if (!list.length) return { error: 'no-files' };
  if (list.length > MAX_DOC_FILES) return { error: 'too-many' };
  const ready: { label: string; name: string; ext: string; buf: Buffer }[] = [];
  for (const { label, f } of list) {
    const orig = String(f.name || '');
    const ext = (orig.toLowerCase().split('.').pop() || '');
    if (!DOC_EXTS[ext]) return { error: 'bad-type', file: orig.slice(0, 60) };
    if (!f.size || f.size > MAX_DOC_SIZE) return { error: 'bad-size', file: orig.slice(0, 60) };
    const buf = Buffer.from(await f.arrayBuffer());
    if (buf.length < 16 || !magicOk(buf, 'x.' + ext)) return { error: 'bad-file', file: orig.slice(0, 60) };
    ready.push({ label, name: orig.slice(0, 120), ext, buf });
  }
  const out: Saved[] = [];
  for (const r of ready) {
    const stored = crypto.randomBytes(8).toString('hex') + '.' + r.ext;
    await writeStored(stagingPath(ref, stored), r.buf, DOC_EXTS[r.ext]);
    out.push({ label: r.label, name: r.name, stored, size: r.buf.length, mime: DOC_EXTS[r.ext] });
  }
  return { files: out };
}

async function formOf(req: Request) {
  const len = Number(req.headers.get('content-length') || 0);
  if (len > 45 * 1024 * 1024) return 'too-large' as const;
  try {
    return await req.formData();
  } catch {
    return null;
  }
}

/** POST /api/upload-docs: the apply page sends the documents first, under the reference it made */
export async function uploadDocs(req: Request) {
  if (throttled(req)) return json(429, { ok: false, error: 'rate-limited' });
  const fd = await formOf(req);
  if (fd === 'too-large') return json(413, { ok: false, error: 'too-large' });
  if (!fd) return json(400, { ok: false, error: 'bad-request' });
  const ref = String(fd.get('ref') || '').trim().toUpperCase();
  if (!REF_RE.test(ref)) return json(400, { ok: false, error: 'bad-ref' });
  try {
    const r = await saveDocFiles(fd, ref);
    if ('error' in r) return json(400, { ok: false, error: r.error, ...(r.file ? { file: r.file } : {}) });
    return json(200, { ok: true, files: r.files.map((f) => ({ label: f.label, name: f.name, stored: f.stored })) });
  } catch {
    return json(500, { ok: false, error: 'save-failed' });
  }
}

/* ---------- applications ---------- */
async function freeRef(want: string) {
  if (REF_RE.test(want) && !(await prisma.application.findUnique({ where: { refNo: want }, select: { id: true } }))) return want;
  for (let i = 0; i < 20; i++) {
    const ref = 'BL-' + crypto.randomBytes(3).toString('hex').toUpperCase();
    if (!(await prisma.application.findUnique({ where: { refNo: ref }, select: { id: true } }))) return ref;
  }
  throw new Error('no free reference');
}

/** POST /api/application (JSON from the apply page) */
export async function application(req: Request) {
  // a refused application is logged (the reason only), so a problem on the apply page shows in the server log
  const refuse = (status: number, error: string) => (console.warn('[apply] refused:', error), json(status, { ok: false, error }));
  if (throttled(req)) return refuse(429, 'rate-limited');
  const data = await readBody(req);
  if (data === 'too-large') return refuse(413, 'payload too large');
  if (!data) return refuse(400, 'bad-request');
  const email = normEmail(clean(data.email, 120));
  const name = clean(data.name, 120);
  const pw = typeof data.account_password === 'string' ? data.account_password.slice(0, 200) : '';
  const pw2 = typeof data.account_password_confirm === 'string' ? data.account_password_confirm.slice(0, 200) : '';
  if (pw) {
    if (pw.length < 8) return refuse(400, 'password-too-short');
    if (pw !== pw2) return refuse(400, 'password-mismatch');
  }
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) return refuse(400, 'missing-fields');

  // the client account: one per email (a team account's email is never used for a client file)
  let accountCreated = false, accountLinked = false, accountExists = false, signIn = false;
  const session = await getSession().catch(() => null);
  let user = await prisma.user.findUnique({ where: { email } });
  // a team member applying with their own email (e.g. a test): the file is saved on that account, nobody is signed in
  const staff = !!user && isStaff(user.role);
  if (staff) console.warn('[apply] team email used: file saved without sign-in');
  if (user && !staff) {
    if (pw) {
      if (user.active && (await checkPassword(pw, user.passwordHash))) {
        accountLinked = true;
        signIn = true;
      } else accountExists = true; // wrong password: the application is saved, nobody is signed in
    } else if (session && session.sub === user.id) accountLinked = true;
  } else {
    user = await prisma.user.create({
      data: { name, email, phone: clean(data.mobile, 40) || null, nationality: clean(data.citizenship, 80) || null, passwordHash: await hashPassword(pw || crypto.randomBytes(24).toString('hex')), role: 'CUSTOMER' },
    });
    if (pw) {
      accountCreated = accountLinked = signIn = true;
    }
  }

  const visa = clean(data.visa, 60);
  const priceIn = parseInt(String(data.price_aed), 10);
  const v = (await getPrices())[visa];
  const price = Number.isFinite(priceIn) && priceIn > 0 ? priceIn : v ? v.visaFee + v.serviceFee : 0;
  const ref = await freeRef(clean(data.ref, 20).toUpperCase());
  const now = new Date().toISOString();
  const vs: VsMeta & Record<string, unknown> = {
    visa,
    entry: clean(data.travel_date, 20),
    whatsapp: clean(data.whatsapp, 40),
    price,
    history: [{ stage: 0, at: now, by: 'website', note: 'Application received' }],
  };
  const summary = cleanMulti(data.summary, 4000);
  const app = await prisma.application.create({
    data: {
      refNo: ref,
      userId: user.id,
      service: v ? visaLabel(visa) : clean(data.visa_name, 120) || 'Dubai visa',
      fullName: name,
      email,
      phone: clean(data.mobile, 40) || clean(data.whatsapp, 40) || null,
      nationality: clean(data.citizenship, 80) || null,
      notes: summary || null,
      status: 'submitted',
      progress: 10,
      meta: JSON.stringify({ vs }),
      // the website price is the client's quote, accepted when they applied
      ...(price > 0 ? { quote: JSON.stringify(websiteQuote(v ? visaLabel(visa) : clean(data.visa_name, 120) || 'Dubai visa', price, v, now)) } : {}),
    },
  });

  // the enquiry list also shows every online application, linked to its file ("Open application")
  await applicationLead(app, [vs.entry && `Travel date: ${vs.entry}`, app.nationality && `Citizenship: ${app.nationality}`, price > 0 && `Price shown: AED ${price}`, data.whatsapp && `WhatsApp: ${clean(data.whatsapp, 40)}`]);

  // the documents the page uploaded under this reference (/api/upload-docs)
  let docs = 0;
  const want = clean(data.ref, 20).toUpperCase();
  if (Array.isArray(data.documents) && REF_RE.test(want)) {
    for (const d of data.documents.slice(0, MAX_DOC_FILES)) {
      if (!d || typeof d !== 'object') continue;
      const label = clean(d.label, 40);
      const nm = clean(d.name, 120);
      const stored = String(d.stored || '').trim().toLowerCase();
      if (!DOC_LABELS.has(label) || !nm || !STORED_RE.test(stored)) continue;
      const rel = stagingPath(want, stored);
      const buf = await readStored(rel).catch(() => null);
      if (!buf) continue;
      const ext = stored.split('.').pop() || '';
      await prisma.document.create({ data: { applicationId: app.id, name: `${label}: ${nm}`, path: rel, mime: DOC_EXTS[ext] || null, size: buf.length, uploadedBy: 'customer', shared: false } });
      docs++;
    }
  }

  try {
    await ensureToken(app);
    const steps = await stepsFor(app.service);
    if (steps[0]) await setStage(app.id, steps[0].id);
  } catch (e) {
    console.error('[application] steps', (e as Error).message);
  }
  notifyAdmin(
    `New visa application ${ref}`,
    `<h2 style="margin-top:0">New application on brightlink.ae</h2>${rowsTable([
      ['Reference', ref],
      ['Name', name],
      ['Visa', app.service],
      ['Total', price ? 'AED ' + price : ''],
      ['Citizenship', app.nationality],
      ['Email', email],
      ['Mobile', clean(data.mobile, 40)],
      ['WhatsApp', clean(data.whatsapp, 40)],
      ['Travel date', vs.entry || ''],
      ['Documents', String(docs)],
    ])}`,
    email,
    'applications'
  );
  void notifyClient(app, 'welcome');
  void notifyTeam('teamApplication', { name, phone: app.phone || '', email, service: app.service, ref }, app.id, { email: false });

  let clientLoggedIn = !!accountLinked && !signIn && !!session && session.sub === user.id;
  if (signIn) {
    // a team member testing in their own browser stays signed in as staff
    if (!session || !isStaff(session.role)) {
      await startSession(user).catch(() => {});
      clientLoggedIn = true;
    }
  }
  return json(200, { ok: true, ref, account_created: accountCreated, account_linked: accountLinked, account_exists: accountExists, client_logged_in: clientLoggedIn });
}

/** POST /api/lead: contact form and WhatsApp clicks */
export async function lead(req: Request) {
  if (throttled(req)) return json(429, { ok: false });
  const data = await readBody(req);
  if (data === 'too-large') return json(413, { ok: false, error: 'payload too large' });
  if (!data) return json(400, { ok: false });
  let kind = clean(data.kind, 30);
  if (kind !== 'contact_form' && kind !== 'whatsapp_click' && kind !== 'consultation') kind = 'other';
  const d = data.data && typeof data.data === 'object' ? data.data : {};
  const bits: string[] = [];
  if (d.subject) bits.push('Subject: ' + clean(d.subject, 120));
  if (d.message) bits.push(cleanMulti(d.message, 2000));
  const contact = clean(d.email || d.phone, 120);
  const name = clean(d.name, 120) || (kind === 'whatsapp_click' ? 'WhatsApp click' : 'Website visitor');
  const isMail = /^\S+@\S+\.\S+$/.test(contact);
  // an empty form (no contact, no message) is not an enquiry: answered "ok" so the page goes on, but not saved
  // (bots sent empty forms that showed up as leads without a name or number)
  if (kind !== 'whatsapp_click' && !contact && !bits.length && !clean(d.name, 120)) return json(200, { ok: true });
  await prisma.lead.create({
    data: {
      name,
      email: isMail ? contact : null,
      phone: isMail ? clean(d.phone, 40) || null : contact || null,
      message: bits.join('\n') || null,
      source: (kind === 'contact_form' ? 'Contact form' : kind === 'consultation' ? 'Free consultation form' : kind === 'whatsapp_click' ? 'WhatsApp click' : 'Website') + (data.page ? ' · ' + clean(data.page, 120) : ''),
      seen: kind === 'whatsapp_click',
    },
  });
  if (kind === 'contact_form' || kind === 'consultation') {
    notifyAdmin(
      `${kind === 'consultation' ? 'Consultation request' : 'New enquiry'}: ${name}`,
      `<h2 style="margin-top:0">New website enquiry</h2>${rowsTable([
        ['Name', name],
        ['Contact', contact],
        ['Page', clean(data.page, 120)],
        ['Message', bits.join('\n')],
      ])}`,
      isMail ? contact : undefined,
      'leads'
    );
  }
  return json(200, { ok: true });
}

/* ---------- website feedback popup ("How was your experience with Brightlink?") ---------- */
const RATING = ['', 'Poor', 'Fair', 'Okay', 'Good', 'Outstanding'];
export async function feedback(req: Request) {
  if (throttled(req)) return json(429, { ok: false });
  const data = await readBody(req);
  if (data === 'too-large') return json(413, { ok: false, error: 'payload too large' });
  if (!data) return json(400, { ok: false });
  if (data.hp) return json(200, { ok: true }); // filled in by robots only
  const rating = Math.round(Number(data.rating));
  if (!(rating >= 1 && rating <= 5)) return json(400, { ok: false });
  const tags = Array.isArray(data.tags) ? data.tags.slice(0, 12).map((t: unknown) => clean(t, 60)).filter(Boolean) : [];
  const message = cleanMulti(data.message, 500);
  const name = clean(data.name, 120);
  const email = clean(data.email, 160);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { ok: false });
  const phone = clean(data.phone, 40);
  const page = clean(data.page, 160);
  const lines = [`Rating: ${rating}/5 (${RATING[rating]})`];
  if (tags.length) lines.push((rating >= 4 ? 'Liked: ' : 'Could improve: ') + tags.join(', '));
  if (message) lines.push(message);
  if (data.consent && (email || phone)) lines.push('May be contacted about this feedback.');
  await prisma.lead.create({
    data: {
      name: name || 'Website feedback',
      email: email || null,
      phone: phone || null,
      message: lines.join('\n'),
      source: 'Website feedback' + (page ? ' · ' + page : ''),
      seen: false,
    },
  });
  notifyAdmin(
    `Website feedback: ${rating}/5 (${RATING[rating]})`,
    `<h2 style="margin-top:0">New website feedback</h2>${rowsTable([
      ['Rating', `${rating}/5 (${RATING[rating]})`],
      ['Name', name],
      ['Contact', email || phone],
      ['Page', page],
      ['Feedback', lines.slice(1).join('\n')],
    ])}`,
    email || undefined,
    'leads'
  );
  return json(200, { ok: true });
}

/* ---------- status (tracking page, chat, client portal) ---------- */
type Full = Application & { documents: Document[]; messages: Message[]; payments: Payment[] };
const withAll = { documents: { orderBy: { createdAt: 'asc' as const } }, messages: { orderBy: { createdAt: 'asc' as const } }, payments: { orderBy: { createdAt: 'asc' as const } } };
const lastName = (n: string) => String(n || '').trim().split(/\s+/).pop()!.toLowerCase();

/** Reference + last name, as before: no match, no data */
async function matchApplication(refIn: string, nameIn: string): Promise<Full | null> {
  const ref = clean(refIn, 24).toUpperCase();
  const name = clean(nameIn, 80);
  if (!/^BL-[A-Z0-9]{4,10}$/.test(ref) || name.length < 2) return null;
  const a = await prisma.application.findUnique({ where: { refNo: ref }, include: withAll });
  if (a && a.fullName && lastName(a.fullName) === lastName(name)) return a;
  return null;
}

const CONDITIONAL: Record<string, { label: string; tone: string; text: string }> = {
  'awaiting-client': { label: 'Your Response Is Required', tone: 'warn', text: 'We are waiting for your response so we can continue processing your application. Please contact our team.' },
  rejected: { label: 'Application Not Approved', tone: 'bad', text: 'Your application was not approved by the relevant authority. Please contact support for next steps.' },
  cancelled: { label: 'Application Cancelled', tone: 'bad', text: 'This application has been cancelled. Please contact support if you believe this is a mistake.' },
  'on-hold': { label: 'Application Temporarily On Hold', tone: 'mut', text: 'This application is temporarily on hold. Our team will contact you when processing resumes.' },
};
const FINAL = new Set(['approved', 'issued', 'completed', 'cancelled', 'rejected']);
const toneOf = (key: string) => (CONDITIONAL[key] ? CONDITIONAL[key].tone : ['completed', 'issued', 'approved'].includes(key) ? 'ok' : key === 'new' ? 'mut' : 'info');
const isPaidRow = (p: Payment) => p.status === 'paid';

export async function statusPayload(a: Full) {
  const steps = await stepsFor(a.service);
  const curId = currentStageId(a, steps) || steps[0]?.id || 'new';
  const curIdx = Math.max(0, steps.findIndex((s) => s.id === curId));
  const dates = stageDatesOf(a);
  const overrides = stageStatusOf(a);
  const dec = decisionOf(a);
  const vs = vsOf(a) as VsMeta & Record<string, any>;
  // a status on top of the steps: the decision, or a step the team put on hold / waiting for the client
  let status = curId;
  if (dec.result === 'rejected') status = 'rejected';
  else if (dec.result === 'withdrawn') status = 'cancelled';
  else if (dec.result === 'on_hold' || overrides[curId] === 'hold') status = 'on-hold';
  else if (overrides[curId] === 'action') status = 'awaiting-client';
  const cond = CONDITIONAL[status];
  const cur = steps[curIdx];
  if (!dates[steps[0]?.id || 'new']) dates[steps[0]?.id || 'new'] = a.createdAt.toISOString();
  const stages = steps.map((s, i) => ({ key: s.id, label: s.name, state: i === curIdx && !cond ? 'now' : i <= curIdx ? 'done' : 'todo', ts: dates[s.id] || '' }));
  // what the client was told at each step reached (the team's own note for that step, otherwise the step's text)
  const notes = new Map<number, string>();
  for (const h of vs.history || []) if (h.clientNote) notes.set(h.stage, h.clientNote);
  const updates = steps
    .map((s, i) => ({ ts: dates[s.id] || '', status: s.id, label: s.name, text: notes.get(i) || s.next || '' }))
    .filter((u, i) => i <= curIdx && u.ts && u.text);
  if (cond && dec.at) updates.push({ ts: dec.at, status, label: cond.label, text: dec.reason || cond.text });
  const times = [a.updatedAt.toISOString(), ...updates.map((u) => u.ts)].filter(Boolean).sort();
  const shared = a.documents.filter((d) => d.uploadedBy !== 'customer' && d.shared);
  const res = vs.resolution;
  const total = Number(vs.price) || 0;
  const v = (await getPrices())[vs.visa || ''];
  let breakdown: { visa_fee: number; service_fee: number; total: number } | null = null;
  if (total && v) breakdown = { visa_fee: v.visaFee, service_fee: v.visaFee + v.serviceFee === total ? v.serviceFee : Math.max(0, total - v.visaFee), total };
  const paid: { amount: number; at: Date }[] = a.payments.filter(isPaidRow).map((p) => ({ amount: p.amount, at: p.paidAt || p.updatedAt }));
  // a payment made on the website's own pay page (Ziina)
  if (vs.pay?.status === 'paid') paid.push({ amount: parseFloat(String(vs.pay.amountPaid || vs.pay.amount || total).replace(/[^\d.]/g, '')) || 0, at: new Date(vs.pay.paidAt || vs.pay.at || a.updatedAt) });
  const paidSum = paid.reduce((s, p) => s + p.amount, 0);
  const terminal = ['rejected', 'cancelled', 'on-hold'].includes(status);
  const payIdx = steps.findIndex((s) => s.id === 'awaiting-payment');
  return {
    status,
    label: cond ? cond.label : cur?.name || status,
    conditional: !!cond,
    tone: toneOf(status),
    stage_note: cond ? dec.reason || cond.text : notes.get(curIdx) || cur?.next || '',
    can_pay: !paid.length && !terminal && payIdx >= 0 && curIdx >= payIdx,
    price_breakdown: breakdown,
    progress: Math.round(((curIdx + 1) / Math.max(1, steps.length)) * 100),
    visa: a.service || '',
    created: a.createdAt.toISOString(),
    last_updated: times[times.length - 1] || a.createdAt.toISOString(),
    official_ref: vs.officialRef || dec.refNo || '',
    authority: vs.authority || '',
    stages,
    updates,
    messages: a.messages.filter((m) => m.fromAdmin && m.channel !== 'internal').map((m) => ({ ts: m.createdAt.toISOString(), text: m.body })),
    docs: shared.map((d) => ({ label: d.name.includes(': ') ? d.name.split(': ')[0] : 'Document', name: d.name.includes(': ') ? d.name.split(': ').slice(1).join(': ') : d.name, stored: d.id })),
    uploaded_docs: a.documents.filter((d) => d.uploadedBy === 'customer').map((d) => ({ label: d.name.includes(': ') ? d.name.split(': ')[0] : 'Document', name: d.name.includes(': ') ? d.name.split(': ').slice(1).join(': ') : d.name })),
    refund: res && res.status ? { status: res.status, amount: res.amount ?? null, date: res.date || '', comment: res.comment || '', proof: res.proof ? { stored: 'refund-proof', name: res.proof.name || 'Refund proof' } : null } : null,
    _paid: { paid: paid.length > 0, at: paid.length ? paid[paid.length - 1].at.toISOString() : '', amount: paidSum, total },
  };
}
const publicStatus = (p: Awaited<ReturnType<typeof statusPayload>>) => {
  const { _paid, ...rest } = p;
  return rest;
};

/** GET /api/status?ref=&name= */
export async function status(req: Request) {
  if (throttled(req)) return json(429, { ok: false });
  const q = new URL(req.url).searchParams;
  const a = await matchApplication(q.get('ref') || '', q.get('name') || '');
  if (!a) return json(200, { ok: false });
  return json(200, { ok: true, ...publicStatus(await statusPayload(a)) });
}

/** Sends one document the team shared with the client (or the refund proof) */
async function sendDoc(a: Full, f: string) {
  if (f === 'refund-proof') {
    const p = vsOf(a).resolution?.proof;
    if (!p?.path) return notFound();
    return fileResponse(p.path, p.name || 'refund-proof');
  }
  const d = a.documents.find((x) => x.id === f && x.uploadedBy !== 'customer' && x.shared);
  if (!d) return notFound();
  return fileResponse(d.path, d.name.split(': ').pop() || 'document', d.mime || undefined);
}
async function fileResponse(rel: string, name: string, mime?: string) {
  const buf = await readStored(rel).catch(() => null);
  if (!buf) return notFound();
  const ext = (name.split('.').pop() || rel.split('.').pop() || '').toLowerCase();
  const type = mime || DOC_EXTS[ext] || 'application/octet-stream';
  const safe = name.replace(/[^\w.\- ]+/g, '_').slice(0, 100) || 'document';
  return new Response(new Uint8Array(buf), { status: 200, headers: { 'Content-Type': type, 'Content-Disposition': `attachment; filename="${safe}"`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
}

/** GET /api/download?ref=&name=&f= */
export async function download(req: Request) {
  if (throttled(req)) return json(429, { ok: false });
  const q = new URL(req.url).searchParams;
  const a = await matchApplication(q.get('ref') || '', q.get('name') || '');
  const f = String(q.get('f') || '').trim();
  if (!a || !/^[a-z0-9-]{6,40}$/i.test(f)) return notFound();
  return sendDoc(a, f);
}

/* ---------- client portal (/portal, /portal-login, /portal-reset) ---------- */
export async function client() {
  const s = await getSession().catch(() => null);
  if (!s) return null;
  const u = await prisma.user.findUnique({ where: { id: s.sub } });
  if (!u || !u.active) return null;
  return u;
}
const publicAccount = (u: { email: string; name: string; createdAt: Date }) => ({ email: u.email, name: u.name || '', created: u.createdAt.toISOString() });
/** an application belongs to the account it was filed to, or carries the account's email */
const ownsWhere = (u: { id: string; email: string }) => ({ OR: [{ userId: u.id }, { email: u.email }] });

export async function portalLogin(req: Request) {
  const ip = clientIp(req);
  if (throttled(req)) return json(429, { ok: false, error: 'rate-limited' });
  const data = await readBody(req);
  if (!data || data === 'too-large') return json(400, { ok: false });
  if (!rateLimit('dvp-login:' + ip, 10, 15 * 60_000)) return json(429, { ok: false, error: 'locked', minutes: 15 });
  const email = normEmail(data.email);
  const password = typeof data.password === 'string' ? data.password : '';
  const u = email ? await prisma.user.findUnique({ where: { email } }) : null;
  if (!u || !u.active || isStaff(u.role) || !(await checkPassword(password, u.passwordHash))) return json(401, { ok: false, error: 'wrong-credentials' });
  await prisma.user.update({ where: { id: u.id }, data: { lastLoginAt: new Date() } }).catch(() => {});
  await startSession(u);
  return json(200, { ok: true, account: publicAccount(u) });
}

export async function portalLogout() {
  const { endSession } = await import('@/lib/auth');
  await endSession();
  return json(200, { ok: true });
}

export async function portalMe(req: Request) {
  if (throttled(req)) return json(429, { ok: false });
  const u = await client();
  if (!u) return json(401, { ok: false, error: 'login-required' });
  const apps = await prisma.application.findMany({ where: ownsWhere(u), include: withAll, orderBy: { createdAt: 'desc' } });
  let unread = 0;
  const list = [];
  for (const a of apps) {
    const p = await statusPayload(a);
    const n = p.updates.length + p.messages.length;
    unread += n;
    list.push({ ref: a.refNo, visa: p.visa, created: p.created, status: p.status, label: p.label, tone: p.tone, progress: p.progress, docs_count: p.docs.length, paid: p._paid.paid, pay_status: p._paid.paid ? 'paid' : 'unpaid', last_updated: p.last_updated, unread: n, _final: FINAL.has(p.status) || p.status === 'completed' });
  }
  return json(200, {
    ok: true,
    account: publicAccount(u),
    counts: { applications: list.length, in_progress: list.filter((x) => !x._final).length, unread_messages: unread },
    applications: list.map(({ _final, ...x }) => x),
  });
}

async function ownApp(u: { id: string; email: string }, refIn: string) {
  const ref = clean(refIn, 24).toUpperCase();
  if (!ref) return null;
  const a = await prisma.application.findUnique({ where: { refNo: ref }, include: withAll });
  if (!a || !(a.userId === u.id || normEmail(a.email) === u.email)) return null;
  return a;
}

export async function portalApplication(req: Request) {
  if (throttled(req)) return json(429, { ok: false });
  const u = await client();
  if (!u) return json(401, { ok: false, error: 'login-required' });
  const a = await ownApp(u, new URL(req.url).searchParams.get('ref') || '');
  if (!a) return json(404, { ok: false });
  const p = await statusPayload(a);
  return json(200, {
    ok: true,
    ref: a.refNo,
    ...publicStatus(p),
    paid: p._paid.paid,
    pay_status: p._paid.paid ? 'paid' : 'unpaid',
    paid_at: p._paid.at,
    amount_paid_aed: p._paid.amount,
    price_aed: p._paid.total,
    name: a.fullName || '',
    email: a.email || '',
  });
}

export async function portalDownload(req: Request) {
  if (throttled(req)) return json(429, { ok: false });
  const u = await client();
  if (!u) return notFound();
  const q = new URL(req.url).searchParams;
  const a = await ownApp(u, q.get('ref') || '');
  const f = String(q.get('f') || '').trim();
  if (!a || !/^[a-z0-9-]{6,40}$/i.test(f)) return notFound();
  return sendDoc(a, f);
}

/** POST /api/portal/upload: a missing document, sent from the portal while the application is still open */
export async function portalUpload(req: Request) {
  if (throttled(req)) return json(429, { ok: false, error: 'rate-limited' });
  const u = await client();
  if (!u) return json(401, { ok: false, error: 'login-required' });
  const fd = await formOf(req);
  if (fd === 'too-large') return json(413, { ok: false, error: 'too-large' });
  if (!fd) return json(400, { ok: false, error: 'bad-request' });
  const ref = String(fd.get('ref') || '').trim().toUpperCase();
  if (!REF_RE.test(ref)) return json(400, { ok: false, error: 'bad-ref' });
  const a = await ownApp(u, ref);
  if (!a) return json(404, { ok: false });
  const p = await statusPayload(a);
  if (FINAL.has(p.status)) return json(400, { ok: false, error: 'not-accepting-documents' });
  try {
    const r = await saveDocFiles(fd, ref);
    if ('error' in r) return json(400, { ok: false, error: r.error, ...(r.file ? { file: r.file } : {}) });
    for (const f of r.files) {
      await prisma.document.create({ data: { applicationId: a.id, name: `${f.label}: ${f.name}`, path: stagingPath(ref, f.stored), mime: f.mime, size: f.size, uploadedBy: 'customer', shared: false } });
    }
    await prisma.application.update({ where: { id: a.id }, data: { seen: false } });
    const labels = [...new Set(r.files.map((f) => f.label))].join(', ');
    notifyAdmin(`Documents uploaded: ${a.refNo}`, `<p>${escapeHtml(a.fullName)} uploaded <b>${escapeHtml(labels)}</b> via the client portal for application <b>${escapeHtml(a.refNo)}</b>.</p>`, a.email || undefined, 'applications');
    return json(200, { ok: true, files: r.files.map((f) => ({ label: f.label, name: f.name })) });
  } catch {
    return json(500, { ok: false, error: 'save-failed' });
  }
}

/** POST /api/portal/forgot: a one-hour link to /portal-reset (same answer whether or not the email has an account) */
export async function portalForgot(req: Request) {
  if (throttled(req)) return json(429, { ok: false, error: 'rate-limited' });
  const data = await readBody(req);
  if (!data || data === 'too-large') return json(400, { ok: false });
  const email = normEmail(data.email);
  if (email && rateLimit('dvp-forgot:' + clientIp(req), 5, 10 * 60_000)) {
    const u = await prisma.user.findUnique({ where: { email } });
    if (u && u.active && !isStaff(u.role) && !(u.resetToken && u.resetExpires && u.resetExpires > new Date())) {
      const token = crypto.randomBytes(32).toString('base64url');
      await prisma.user.update({ where: { id: u.id }, data: { resetToken: token, resetExpires: new Date(Date.now() + 3600_000) } });
      const base = (process.env.NEXT_PUBLIC_SITE_URL || SITE_URL).replace(/\/+$/, '');
      const link = `${base}/portal-reset?token=${encodeURIComponent(token)}`;
      await sendMail({
        to: u.email,
        subject: 'Your Brightlink login link',
        html: `<p>Hello ${escapeHtml(u.name || '')},</p><p>Use the button below to open your client portal and set a new password. The link works once and is valid for 1 hour.</p><p><a href="${link}" style="display:inline-block;background:#0b6e4f;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Open my client portal</a></p><p>If you did not ask for this, you can ignore this email.</p><p>Brightlink</p>`,
      }).catch(() => {});
    }
  }
  return json(200, { ok: true });
}

/** the user a (still valid) reset link belongs to */
export async function resetUser(token: string) {
  const t = String(token || '').trim();
  if (!t || t.length < 20) return null;
  const u = await prisma.user.findFirst({ where: { resetToken: t, resetExpires: { gt: new Date() } } });
  if (!u || !u.active || isStaff(u.role)) return null;
  return u;
}

/** POST /api/portal/reset: sets the new password (the link is used up) */
export async function portalReset(req: Request) {
  if (throttled(req)) return json(429, { ok: false, error: 'rate-limited' });
  const data = await readBody(req);
  if (!data || data === 'too-large') return json(400, { ok: false });
  const token = String(data.token || '').trim();
  const password = typeof data.password === 'string' ? data.password : '';
  const password2 = typeof data.password_confirm === 'string' ? data.password_confirm : '';
  if (!token || password.length < 8 || password !== password2) return json(400, { ok: false, error: 'invalid' });
  const u = await resetUser(token);
  if (!u) return json(400, { ok: false, error: 'invalid-token' });
  await prisma.user.update({ where: { id: u.id }, data: { passwordHash: await hashPassword(password), resetToken: null, resetExpires: null } });
  await startSession(u);
  return json(200, { ok: true, account: publicAccount(u) });
}

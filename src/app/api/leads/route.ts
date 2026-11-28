// Enquiries from the website forms (the same request the brightlink.ae forms send): saved in Admin → Enquiries,
// the team gets the email alert, the client a confirmation when an email was given.
import { prisma } from '@/lib/db';
import { ok, fail, rateLimit, clientIp, isEmail } from '@/lib/api';
import { notifyAdmin, rowsTable, sendMail, escapeHtml } from '@/lib/mail';
import { getSession } from '@/lib/auth';
import { SITE_NAME } from '@/lib/vs/site';

const FORMS: Record<string, string> = {
  'consultation-cta': 'Free consultation form',
  'home-personal-guidance': 'Personal guidance form',
  'about-page-banner': 'Consultation banner',
};
const str = (v: unknown, n: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

export async function POST(req: Request) {
  if (!rateLimit('lead:' + clientIp(req), 6, 60_000)) return fail('Too many requests, please try again in a minute.', 429);
  const b = await req.json().catch(() => ({}));
  if (b.website || b.company) return ok({ ok: true }); // the hidden field only robots fill in
  const name = str(b.name, 120);
  // "contact" is the phone (or an email) of the website's forms; phone/email are accepted too
  const contact = str(b.contact, 120);
  let phone = str(b.phone, 40);
  let email = str(b.email, 160);
  if (contact) (isEmail(contact) ? (email = email || contact) : (phone = phone || contact));
  let message = String(b.message ?? '').trim().slice(0, 4000);
  const m = message.match(/^Email:\s*(\S+@\S+\.\S+)/);
  if (m && !email) email = m[1];
  if (!name || name.length < 2) return fail('Please enter your name');
  if (!phone && !email) return fail('Please enter a phone number or email');
  if (email && !isEmail(email)) return fail('Please enter a valid email');

  let page = str(b.pageUrl || b.source, 300);
  try {
    if (page) page = new URL(page).pathname;
  } catch {
    /* a path already */
  }
  const form = FORMS[str(b.formId, 60)] || (b.formId ? str(b.formId, 60) : 'Website form');
  const session = await getSession();
  const lead = await prisma.lead.create({
    data: {
      name,
      phone,
      email: email || null,
      nationality: str(b.nationality, 80) || null,
      service: str(b.service, 120) || null,
      message: message || null,
      source: `${form}${page ? ' · ' + page : ''}${b.locale ? ' · ' + str(b.locale, 8) : ''}`.slice(0, 200),
      userId: session?.sub || null,
    },
  });
  notifyAdmin(
    `New enquiry: ${name}${lead.service ? ' — ' + lead.service : ''}`,
    `<h2 style="margin-top:0">New website enquiry</h2>${rowsTable([
      ['Name', name],
      ['Phone', phone],
      ['Email', email],
      ['Service', lead.service],
      ['Form', form],
      ['Page', page],
      ['Message', message],
    ])}`,
    email || undefined,
    'leads'
  );
  if (email) {
    sendMail({
      to: email,
      subject: 'We received your enquiry',
      html: `<p>Dear ${escapeHtml(name)},</p><p>Thank you for contacting ${escapeHtml(SITE_NAME)}. One of our consultants will get back to you shortly.</p><p>Kind regards,<br/>The ${escapeHtml(SITE_NAME)} team</p>`,
    });
  }
  return ok({ ok: true, id: lead.id });
}

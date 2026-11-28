// Admin → Leads & enquiries board: the enquiries with their client file (when there is one), the team and who
// each enquiry is assigned to. Assignments are kept in one setting, so the database needs no new column.
import { prisma } from '@/lib/db';
import { ok, fail } from '@/lib/api';
import { requireStaff } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const ASSIGN_KEY = 'dvp.leadAssign';
const REF_RE = /\bBL-[A-Z0-9]{4,10}\b/;
const digits = (s?: string | null) => String(s || '').replace(/\D/g, '');

async function assignMap(): Promise<Record<string, string>> {
  const row = await prisma.setting.findUnique({ where: { key: ASSIGN_KEY } }).catch(() => null);
  try {
    const v = row ? JSON.parse(row.value) : {};
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}
const saveAssign = (m: Record<string, string>) =>
  prisma.setting.upsert({ where: { key: ASSIGN_KEY }, update: { value: JSON.stringify(m) }, create: { key: ASSIGN_KEY, value: JSON.stringify(m) } });

export async function GET() {
  const s = await requireStaff();
  if (!s) return fail('Unauthorized', 401);
  const [leads, apps, team, assign] = await Promise.all([
    prisma.lead.findMany({ orderBy: { createdAt: 'desc' }, take: 500 }),
    prisma.application.findMany({ select: { id: true, refNo: true, email: true, phone: true }, orderBy: { createdAt: 'desc' } }),
    prisma.user.findMany({ where: { role: { not: 'CUSTOMER' }, active: true }, select: { email: true, name: true }, orderBy: { name: 'asc' } }),
    assignMap(),
  ]);
  const byRef = new Map(apps.map((a) => [a.refNo.toUpperCase(), a]));
  const byMail = new Map<string, (typeof apps)[number]>();
  const byPhone = new Map<string, (typeof apps)[number]>();
  for (const a of apps) {
    if (a.email && !a.email.endsWith('@files.local') && !byMail.has(a.email.toLowerCase())) byMail.set(a.email.toLowerCase(), a);
    const d = digits(a.phone).slice(-9);
    if (d.length >= 8 && !byPhone.has(d)) byPhone.set(d, a);
  }
  const items = leads.map((l) => {
    const ref = (`${l.message || ''} ${l.notes || ''}`.toUpperCase().match(REF_RE) || [])[0];
    const d = digits(l.phone).slice(-9);
    const app = (ref && byRef.get(ref)) || (l.email && byMail.get(l.email.toLowerCase())) || (d.length >= 8 && byPhone.get(d)) || null;
    return { ...l, assignee: assign[l.id] || '', app: app ? { id: app.id, refNo: app.refNo } : null };
  });
  return ok({ items, team });
}

export async function POST(req: Request) {
  const s = await requireStaff();
  if (!s) return fail('Unauthorized', 401);
  const b = await req.json().catch(() => ({}));
  if (b.action === 'assign') {
    const id = String(b.id || '');
    const email = String(b.email || '').trim().toLowerCase();
    if (!id || !(await prisma.lead.findUnique({ where: { id }, select: { id: true } }))) return fail('Enquiry not found', 404);
    if (email && !(await prisma.user.findFirst({ where: { email, role: { not: 'CUSTOMER' } }, select: { id: true } }))) return fail('Choose a team member');
    const m = await assignMap();
    if (email) m[id] = email;
    else delete m[id];
    await saveAssign(m);
    return ok({ ok: true });
  }
  if (b.action === 'delete') {
    const ids = (Array.isArray(b.ids) ? b.ids : []).map(String).filter(Boolean).slice(0, 500);
    if (!ids.length) return fail('Nothing selected');
    const r = await prisma.lead.deleteMany({ where: { id: { in: ids } } });
    const m = await assignMap();
    let changed = false;
    for (const id of ids) if (m[id]) (delete m[id], (changed = true));
    if (changed) await saveAssign(m);
    return ok({ deleted: r.count });
  }
  return fail('Unknown action');
}

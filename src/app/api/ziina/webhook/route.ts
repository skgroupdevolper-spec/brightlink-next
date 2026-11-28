// Ziina payment notifications, at the address the Ziina account's (single) webhook was registered with.
// The body is signed (X-Hmac-Signature, the webhook secret) and nothing is trusted from it: every payment is
// confirmed by asking Ziina itself (payment requests from the admin, and payments made on the website).
import crypto from 'crypto';
import { prisma } from '@/lib/db';
import { getSetting } from '@/lib/settings';
import { recheckPending } from '@/lib/portal/payments';
import { checkIntent } from '@/lib/vs/pay';
import { vsOf } from '@/lib/vs/apps';
import { rateLimit } from '@/lib/api';

export const dynamic = 'force-dynamic';

function signedOk(raw: string, sig: string, secret: string) {
  try {
    const want = crypto.createHmac('sha256', secret).update(raw, 'utf8').digest();
    const got = Buffer.from(String(sig).trim(), 'hex');
    return got.length === want.length && crypto.timingSafeEqual(got, want);
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > 256 * 1024) return Response.json({ ok: false }, { status: 413 });
  const cfg = await getSetting('payments').catch(() => ({}) as Record<string, any>);
  const secret = String(process.env.ZIINA_WEBHOOK_SECRET || cfg.ziinaWebhook || '').trim();
  if (!secret || !signedOk(raw, req.headers.get('x-hmac-signature') || '', secret)) return Response.json({ ok: false }, { status: 400 });
  if (!rateLimit('ziina-webhook', 120, 60_000)) return Response.json({ ok: false }, { status: 429 });
  let evt: any = null;
  try {
    evt = JSON.parse(raw);
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  try {
    if (evt?.event === 'payment_intent.status.updated') {
      // payment requests sent from the admin (Payments)
      await recheckPending('ziina');
      // a payment made on the website's own pay page: the application holding this intent
      const id = String(evt.data?.id || '').replace(/[^\w-]/g, '').slice(0, 80);
      if (id) {
        const a = await prisma.application.findFirst({ where: { meta: { contains: id } }, select: { id: true, refNo: true, meta: true, fullName: true, phone: true, email: true } });
        const vs = a ? vsOf(a) : null;
        if (a && vs && vs.pay?.intent === id && vs.pay?.status !== 'paid') await checkIntent(a, id, vs);
      }
    }
  } catch (e) {
    console.error('[ziina] webhook', (e as Error).message);
  }
  return Response.json({ received: true });
}

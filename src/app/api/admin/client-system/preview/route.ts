import { fail } from '@/lib/api';
import { requireStaff } from '@/lib/auth';
import { getSetting } from '@/lib/settings';
import { makePdf } from '@/lib/portal/pdf';
import { emailHtml, fillTpl } from '@/lib/portal/notify';
import { emailPage } from '@/lib/mail';

export const dynamic = 'force-dynamic';

/** Sample quote, receipt or email with the saved settings (Admin > Emails & PDFs > Preview). */
export async function GET(req: Request) {
  if (!(await requireStaff())) return fail('Unauthorized', 401);
  const kind = new URL(req.url).searchParams.get('kind') || 'quote';
  if (kind === 'email') {
    const cfg = await getSetting('clientMail');
    const v = { name: 'Sara', ref: 'BL-1A2B3C', service: '30-Day Tourist Visa (Single entry)', total: 'AED 570.00', link: '#' };
    const site = await getSetting('site');
    const html = emailHtml(fillTpl(cfg.events.quote.body, v), cfg.signOff, 'View my quotation');
    return new Response(`<p style="font:13px system-ui;color:#666;margin:12px">Subject: <b>${fillTpl(cfg.events.quote.subject, v)}</b></p>${emailPage(html, site.name || 'Brightlink')}`, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
  const quote = kind !== 'receipt';
  const pdf = await makePdf(
    quote
      ? { kind: 'quote', name: 'Sara Ahmed', ref: 'BL-1A2B3C', facts: [['Service', '30-Day Tourist Visa (Single entry)']], lines: [['30-Day Tourist Visa (Single entry): visa fee', 'AED 350.00'], ['30-Day Tourist Visa (Single entry): service fee', 'AED 220.00']], totalLabel: 'Total', total: 'AED 570.00' }
      : { kind: 'receipt', name: 'Sara Ahmed', ref: 'BL-1A2B3C', facts: [['Receipt no.', 'BL-1A2B3C-R1'], ['Paid on', new Date().toLocaleDateString('en-GB')], ['Payment method', 'Card']], desc: '30-Day Tourist Visa (Single entry)', lines: [['Visa fee', 'AED 570.00'], ['Card fee (UAE card)', 'AED 16.61']], totalLabel: 'Amount received', total: 'AED 586.61' },
  );
  return new Response(Buffer.from(pdf), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="sample-${quote ? 'quote' : 'receipt'}.pdf"` } });
}

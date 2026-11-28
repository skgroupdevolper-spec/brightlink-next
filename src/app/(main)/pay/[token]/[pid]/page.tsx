import { notFound } from 'next/navigation';
import { ArrowRight, Check, Landmark, Lock } from 'lucide-react';
import { prisma } from '@/lib/db';
import { getSetting } from '@/lib/settings';
import { byToken, charged, fileLink, money } from '@/lib/portal/files';
import { cardFee, payOnline } from '@/lib/portal/payments';
import SlipUpload from '@/components/portal/SlipUpload';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Choose your card', robots: { index: false, follow: false } };

const PROVIDER: Record<string, string> = { ziina: 'Ziina', stripe: 'Stripe', totalpay: 'TotalPay', ngenius: 'Network International', telr: 'Telr' };
const num = (n: unknown) => String(Number(n) || 0);

/** Payment page of one payment request: one small card with the card choices (fee shown first) and bank transfer */
export default async function PayPage({ params, searchParams }: { params: Promise<{ token: string; pid: string }>; searchParams: Promise<Record<string, string>> }) {
  const { token, pid } = await params;
  const sp = await searchParams;
  const a = await byToken(token);
  const p = a ? await prisma.payment.findFirst({ where: { id: pid, applicationId: a.id } }) : null;
  if (!a || !p) notFound();
  const [cfg, site] = await Promise.all([getSetting('payments'), getSetting('site')]);
  const online = payOnline(cfg);
  const back = await fileLink(a);
  const base = `/api/portal/${token}/pay/${p.id}`;
  const cur = cfg.currency || 'AED';
  const paid = p.status === 'paid';
  const vat = Number(cfg.feeVatPct ?? 5);
  const feeRule = (k: 'local' | 'intl') => `${num(k === 'intl' ? cfg.feeIntlPct : cfg.feeLocalPct)}% + ${cur} ${num(cfg.feeFixed)}${vat ? ` + ${vat}% VAT` : ''}`;
  const wa = String(site.whatsapp || '').replace(/\D/g, '');
  const waText = `Hello, I would like to pay by bank transfer. Reference ${a.refNo}, ${p.label}, ${money(p.amount, cur)}.`;
  const hasBank = cfg.bankOn && [cfg.bankName, cfg.bankHolder, cfg.bankIban, cfg.bankAccount].some(Boolean);

  return (
    <section className="grid min-h-[100svh] place-items-center bg-[#f6f1e4] bg-[radial-gradient(ellipse_at_top,#fbf8ef_0%,#f3ecda_70%)] px-4 py-10">
      <div className="w-full max-w-[400px]">
        <div className="overflow-hidden rounded-2xl bg-white shadow-[0_30px_80px_rgba(10,40,30,0.16)] ring-1 ring-[#e7dfc9]">
          <div className="flex items-center justify-center gap-2.5 bg-gradient-to-br from-[#072a20] via-[#0a3d2f] to-[#0e5c46] px-5 py-4">
            <img src="/brand/vs-emblem-64.png" alt="" width={30} height={30} className="h-[30px] w-[30px] rounded-full" />
            <span className="text-sm font-bold tracking-wide text-[#e8c964]">{site.name || 'Brightlink'}</span>
          </div>

          <div className="px-5 pb-6 pt-6 text-center">
            <h1 className="text-[1.45rem] font-bold text-[#a5811f]">{paid ? 'Payment received' : 'Choose your card'}</h1>
            <p className="mt-2 text-[0.8rem] text-gray-500">
              {p.label} · {a.refNo}
            </p>
            <p className="mt-0.5 text-base font-bold text-[#43544d]">{money(p.amount, cur)}</p>

            {paid && (
              <p className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200">
                <Check className="h-4 w-4" /> Paid. Receipt {p.receiptNo}. Thank you!
              </p>
            )}
            {sp.error && !paid && (
              <p className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-left text-sm font-semibold text-red-700 ring-1 ring-red-200">
                The payment page could not be opened. Please try again{hasBank || wa ? ', or pay by bank transfer' : ''}.
                {sp.why && <span className="mt-1 block text-xs font-normal text-red-600">Card provider said: {String(sp.why).slice(0, 160)}</span>}
              </p>
            )}

            {!paid && (
              <div className="mt-5 rounded-xl bg-[#fdf9ee] p-4 text-left text-[0.78rem] leading-relaxed text-gray-700 ring-1 ring-[#efe3bf]">
                <p className="font-bold text-gray-900">Secure Online Payment{PROVIDER[cfg.provider] ? ` (${PROVIDER[cfg.provider]})` : ''}</p>
                <p className="whitespace-pre-line">{cfg.payText || 'Pay conveniently using our secure online payment link.'}</p>
                {online && cfg.feeOn && (
                  <p className="mt-3">
                    <b className="text-gray-900">Payment Gateway Fee:</b> For local UAE bank cards, {feeRule('local').replace(` + ${vat}% VAT`, '')}. For international bank cards, {feeRule('intl').replace(` + ${vat}% VAT`, '')}. The fee is shown before you confirm the payment.
                  </p>
                )}
                {(hasBank || wa) && !/bank transfer/i.test(cfg.payText || "") && <p className="mt-3 border-l-[3px] border-[#c9a227] pl-2.5 text-gray-600">Alternatively, you may pay by bank transfer to our official company account.</p>}
              </div>
            )}

            {!paid && online && cfg.feeOn && (
              <div className="mt-4 space-y-2.5">
                {(['local', 'intl'] as const).map((k) => {
                  const fee = cardFee(cfg, p.amount, k);
                  return (
                    <a key={k} href={`${base}?card=${k}`} className="group flex items-center justify-between gap-3 rounded-xl px-4 py-3.5 text-left ring-1 ring-[#e7d9ab] transition hover:bg-[#fdf9ee] hover:ring-[#c9a227] hover:shadow-md">
                      <span className="min-w-0">
                        <span className="block text-sm font-bold text-gray-900">{k === 'local' ? 'UAE bank card' : 'International bank card'}</span>
                        <span className="mt-0.5 block text-[0.68rem] leading-snug text-gray-500">
                          {k === 'local' ? 'Card issued by a bank in the UAE' : 'Card issued outside the UAE'} · {feeRule(k)}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-[0.65rem] text-gray-500">Fee {money(fee, cur)}</span>
                        <span className="block text-[0.95rem] font-extrabold text-gray-900">{money(charged({ amount: p.amount, fee }), cur)}</span>
                        <span className="inline-flex items-center gap-0.5 text-[0.68rem] font-bold text-[#a5811f]">
                          Pay now <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" />
                        </span>
                      </span>
                    </a>
                  );
                })}
              </div>
            )}
            {!paid && online && !cfg.feeOn && (
              <a href={base} className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-br from-[#0e5c46] to-[#0a3d2f] px-5 py-3 text-sm font-bold text-white shadow-md hover:brightness-110">
                Pay {money(p.amount, cur)} now <ArrowRight className="h-4 w-4" />
              </a>
            )}
            {!paid && !online && p.link && (
              <a href={p.link} rel="noopener noreferrer" className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-br from-[#0e5c46] to-[#0a3d2f] px-5 py-3 text-sm font-bold text-white shadow-md hover:brightness-110">
                Open the payment link <ArrowRight className="h-4 w-4" />
              </a>
            )}

            {!paid && wa && (
              <a
                href={`https://wa.me/${wa}?text=${encodeURIComponent(waText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#b8922a] px-5 py-3 text-[0.8rem] font-bold text-white shadow-sm transition hover:bg-[#a5811f]"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.5-.3Z" /></svg>
                Ask for bank transfer on WhatsApp
              </a>
            )}

            {!paid && hasBank && (
              <details className="group mt-3 rounded-xl text-left ring-1 ring-[#e7dfc9]">
                <summary className="flex cursor-pointer list-none items-center justify-center gap-2 px-4 py-2.5 text-[0.78rem] font-bold text-gray-700 hover:text-[#0e5c46]">
                  <Landmark className="h-4 w-4" /> Show our bank details
                </summary>
                <div className="border-t border-[#efe8d6] px-4 pb-4">
                  <dl className="divide-y divide-[#f2ecdd] text-[0.78rem]">
                    {[
                      ['Bank', cfg.bankName],
                      ['Account name', cfg.bankHolder],
                      ['IBAN', cfg.bankIban],
                      ['Account no.', cfg.bankAccount],
                      ['SWIFT', cfg.bankSwift],
                      ['Amount', money(p.amount, cur)],
                      ['Reference', a.refNo],
                    ]
                      .filter(([, v]) => v)
                      .map(([k, v]) => (
                        <div key={k} className="flex justify-between gap-4 py-2">
                          <dt className="text-gray-500">{k}</dt>
                          <dd className="select-all text-right font-semibold text-gray-900">{v}</dd>
                        </div>
                      ))}
                  </dl>
                  {cfg.bankNote && <p className="mt-2 whitespace-pre-line text-[0.72rem] text-gray-500">{cfg.bankNote}</p>}
                  <SlipUpload token={token} pid={p.id} sent={!!p.slipPath} />
                </div>
              </details>
            )}

            <a href={back} className="mt-5 inline-block text-[0.78rem] font-semibold text-gray-800 hover:text-[#0e5c46]">
              ← Back to my file
            </a>
          </div>
        </div>
        <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[0.7rem] text-gray-500">
          <Lock className="h-3.5 w-3.5" /> You pay on the secure page of our payment provider. We never see your card details.
        </p>
      </div>
    </section>
  );
}

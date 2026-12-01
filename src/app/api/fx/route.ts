// Exchange rates from 1 AED (for the client dashboard's "show amounts in my currency"). Free source, kept 6 hours.
export const dynamic = 'force-dynamic';

// used only when the live rates cannot be fetched (indicative)
const FALLBACK: Record<string, number> = {
  AED: 1, USD: 0.2723, EUR: 0.25, GBP: 0.214, INR: 22.7, PKR: 76, SAR: 1.021, QAR: 0.991, KWD: 0.0837, OMR: 0.1048, BHD: 0.1026,
  CNY: 1.97, RUB: 25, TRY: 9.3, CAD: 0.38, AUD: 0.42, JPY: 41, PHP: 15.8, BDT: 33, EGP: 13.3, NGN: 420, ZAR: 5, CHF: 0.24,
  SGD: 0.36, HKD: 2.12, KRW: 380, IDR: 4400, MYR: 1.22, LKR: 81, NPR: 36, KZT: 140, UAH: 11.3, IRR: 11400, PLN: 1.08, SEK: 2.9, NOK: 2.95, BRL: 1.5, MXN: 5.3,
};
let cache: { at: number; rates: Record<string, number>; live: boolean } | null = null;

export async function GET() {
  if (!cache || Date.now() - cache.at > 6 * 3600_000) {
    try {
      const r = await fetch('https://open.er-api.com/v6/latest/AED', { cache: 'no-store', signal: AbortSignal.timeout(6000) });
      const j = await r.json();
      if (j && j.rates && j.rates.USD) cache = { at: Date.now(), rates: j.rates, live: true };
      else throw new Error('no rates');
    } catch {
      if (!cache) cache = { at: Date.now() - 5.5 * 3600_000, rates: FALLBACK, live: false };
    }
  }
  return Response.json({ base: 'AED', live: cache.live, at: new Date(cache.at).toISOString(), rates: cache.rates }, { headers: { 'cache-control': 'public, max-age=1800' } });
}

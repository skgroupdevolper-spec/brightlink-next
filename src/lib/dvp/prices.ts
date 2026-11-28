// The website's visa prices (AED): the prices in js/prices.js, changed in Admin → Visa prices.
// The pages show prices from js/prices.js, so a changed price is written into that file when it is served.
import { VISAS } from '@/lib/vs/site';
import { getVs } from '@/lib/vs/store';

export type VisaPrice = { name: string; short: string; visaFee: number; serviceFee: number };

export async function getPrices(): Promise<Record<string, VisaPrice>> {
  const own = (await getVs('vs.site').catch(() => null))?.dvpPrices || {};
  const out: Record<string, VisaPrice> = {};
  for (const [k, v] of Object.entries(VISAS)) {
    const o = own[k];
    out[k] = o ? { ...v, visaFee: Number(o.visaFee) || 0, serviceFee: Number(o.serviceFee) || 0 } : { ...v };
  }
  return out;
}

/** true when the admin changed at least one price */
export async function pricesChanged() {
  const p = await getPrices();
  return Object.entries(p).some(([k, v]) => v.visaFee !== VISAS[k].visaFee || v.serviceFee !== VISAS[k].serviceFee);
}

/** js/prices.js with the admin's prices in its DVP_PRICES block (the rest of the file unchanged) */
export function pricesJs(file: string, prices: Record<string, VisaPrice>) {
  const keys = Object.keys(prices);
  const w = Math.max(...keys.map((k) => k.length + 3));
  const block =
    'window.DVP_PRICES = {\n' +
    keys.map((k, i) => `  ${(JSON.stringify(k) + ':').padEnd(w)} { visaFee: ${prices[k].visaFee}, serviceFee: ${prices[k].serviceFee} }${i < keys.length - 1 ? ',' : ''}`).join('\n') +
    '\n};';
  return file.replace(/window\.DVP_PRICES = \{[\s\S]*?\n\};/, block);
}

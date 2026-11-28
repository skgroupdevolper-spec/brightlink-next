// The website price of an application as its quote (visa fee + service fee, no VAT), accepted when the
// client applied: the client dashboard then shows the real total and status, and "Pay & confirm" asks for
// the website price. Plain module: also used by scripts/dvp-website-quotes.mjs.

export type WebsitePrice = { visaFee: number; serviceFee: number };

export function websiteQuote(label: string, total: number, price: WebsitePrice | undefined, at: string) {
  const r = (n: number) => Math.round(n * 100) / 100;
  const line = (l: string, unit: number) => ({ label: l, qty: 1, unit: r(unit), amount: r(unit) });
  const lines =
    price && r(price.visaFee + price.serviceFee) === r(total)
      ? [line(`${label}: visa fee`, price.visaFee), line(`${label}: service fee`, price.serviceFee)].filter((l) => l.amount > 0)
      : [line(label, total)];
  return { lines, serviceFee: 0, vatPct: 0, notes: '', sentAt: at, acceptedAt: at };
}

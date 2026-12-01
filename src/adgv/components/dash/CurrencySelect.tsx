'use client';

/**
 * "Show amounts in my currency": every AED amount on the client dashboard gets its value in the chosen currency
 * next to it (≈ USD 336.20), at today's rate. Payments stay in AED.
 */
import { useEffect, useState } from 'react';

const CCY: [string, string][] = [
  ['AED', 'AED · UAE dirham'], ['USD', 'USD · US dollar'], ['EUR', 'EUR · Euro'], ['GBP', 'GBP · British pound'], ['INR', 'INR · Indian rupee'],
  ['PKR', 'PKR · Pakistani rupee'], ['SAR', 'SAR · Saudi riyal'], ['QAR', 'QAR · Qatari riyal'], ['KWD', 'KWD · Kuwaiti dinar'], ['OMR', 'OMR · Omani rial'],
  ['BHD', 'BHD · Bahraini dinar'], ['CNY', 'CNY · Chinese yuan'], ['RUB', 'RUB · Russian ruble'], ['TRY', 'TRY · Turkish lira'], ['CAD', 'CAD · Canadian dollar'],
  ['AUD', 'AUD · Australian dollar'], ['JPY', 'JPY · Japanese yen'], ['KRW', 'KRW · Korean won'], ['PHP', 'PHP · Philippine peso'], ['BDT', 'BDT · Bangladeshi taka'],
  ['LKR', 'LKR · Sri Lankan rupee'], ['NPR', 'NPR · Nepalese rupee'], ['EGP', 'EGP · Egyptian pound'], ['NGN', 'NGN · Nigerian naira'], ['ZAR', 'ZAR · South African rand'],
  ['CHF', 'CHF · Swiss franc'], ['SGD', 'SGD · Singapore dollar'], ['HKD', 'HKD · Hong Kong dollar'], ['IDR', 'IDR · Indonesian rupiah'], ['MYR', 'MYR · Malaysian ringgit'],
  ['KZT', 'KZT · Kazakh tenge'], ['UAH', 'UAH · Ukrainian hryvnia'], ['IRR', 'IRR · Iranian rial'], ['PLN', 'PLN · Polish zloty'], ['SEK', 'SEK · Swedish krona'],
  ['NOK', 'NOK · Norwegian krone'], ['BRL', 'BRL · Brazilian real'], ['MXN', 'MXN · Mexican peso'],
];
const KEY = 'bl_ccy';
const AMT = /AED\s*([\d,]+(?:\.\d+)?)/g;
const SKIP = 'script,style,textarea,input,select,option,.fx-eq,.no-fx';

export function CurrencySelect({ label = 'Currency' }: { label?: string }) {
  const [ccy, setCcy] = useState('AED');
  useEffect(() => {
    try {
      const c = localStorage.getItem(KEY);
      if (c && CCY.some((x) => x[0] === c)) setCcy(c);
    } catch {}
  }, []);
  useEffect(() => {
    document.querySelectorAll('.fx-eq').forEach((e) => e.remove());
    if (ccy === 'AED') return;
    let mo: MutationObserver | null = null;
    let stop = false;
    fetch('/api/fx')
      .then((r) => r.json())
      .then((j: { rates: Record<string, number>; live: boolean; at: string }) => {
        const rate = j?.rates?.[ccy];
        if (stop || !rate) return;
        const fmt = (n: number) => `${ccy} ${n.toLocaleString('en-US', { maximumFractionDigits: n >= 100 ? 0 : 2, minimumFractionDigits: n >= 100 ? 0 : 2 })}`;
        const tip = `≈ at today's rate (1 AED = ${rate} ${ccy}). You pay in AED.`;
        const conv = (txt: string) => {
          const m = [...txt.matchAll(AMT)];
          return m.length ? m.map((x) => fmt(parseFloat(x[1].replace(/,/g, '')) * rate)).join(' · ') : '';
        };
        const put = (after: Node, eq: string) => {
          const nx = after.nextSibling as HTMLElement | null;
          if (nx && nx.nodeType === 1 && nx.classList?.contains('fx-eq')) { if (nx.textContent !== ` ≈ ${eq}`) nx.textContent = ` ≈ ${eq}`; return; }
          const sp = document.createElement('span');
          sp.className = 'fx-eq';
          sp.title = tip;
          sp.textContent = ` ≈ ${eq}`;
          after.parentNode?.insertBefore(sp, after.nextSibling);
          // next to a big amount: on its own small line underneath
          const host = after.parentElement;
          if (host && parseFloat(getComputedStyle(host).fontSize) >= 22) sp.classList.add('fx-big');
        };
        // an element whose text is only an amount, even when it is written in several pieces ("AED " + "500.00")
        const leaf = (e: Element) => {
          if (e.closest(SKIP)) return false;
          const kids = [...e.childNodes].filter((c) => !(c.nodeType === 1 && (c as Element).classList.contains('fx-eq')) && c.nodeType !== 8);
          if (!kids.length || kids.some((c) => c.nodeType !== 3)) return false;
          const text = kids.map((c) => c.nodeValue).join('');
          const eq = conv(text);
          if (!eq) return false;
          put(kids[kids.length - 1], eq);
          return true;
        };
        const mark = (t: Text) => {
          const p = t.parentElement;
          if (!p || p.closest(SKIP)) return;
          if (leaf(p)) return;
          const eq = conv(t.nodeValue || '');
          if (eq) put(t, eq);
        };
        const walk = (root: Node) => {
          if (root.nodeType === 3) return mark(root as Text);
          if (root.nodeType !== 1 || (root as Element).closest(SKIP)) return;
          const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          const list: Text[] = [];
          let n: Node | null;
          while ((n = w.nextNode())) if (/AED|\d/.test(n.nodeValue || '')) list.push(n as Text);
          const seen = new Set<Element>();
          for (const t of list) {
            const p = t.parentElement;
            if (!p || seen.has(p)) continue;
            seen.add(p);
            if (!leaf(p)) [...p.childNodes].forEach((c) => { if (c.nodeType === 3 && AMT.test(c.nodeValue || '')) { AMT.lastIndex = 0; mark(c as Text); } AMT.lastIndex = 0; });
          }
        };
        walk(document.body);
        mo = new MutationObserver((ms) => {
          for (const m of ms) {
            if (m.type === 'characterData') mark(m.target as Text);
            else m.addedNodes.forEach((x) => { if (!(x as Element).classList?.contains('fx-eq')) walk(x); });
          }
        });
        mo.observe(document.body, { subtree: true, childList: true, characterData: true });
      })
      .catch(() => {});
    return () => {
      stop = true;
      mo?.disconnect();
    };
  }, [ccy]);
  return (
    <label className="ccy-pick" title="Show amounts in your currency (you pay in AED)">
      <span className="ccy-ic" aria-hidden="true">{ccy === 'AED' ? 'د.إ' : ccy}</span>
      <select
        className="no-tr"
        aria-label={label}
        value={ccy}
        onChange={(e) => {
          setCcy(e.target.value);
          try { localStorage.setItem(KEY, e.target.value); } catch {}
        }}
      >
        {CCY.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
      </select>
    </label>
  );
}

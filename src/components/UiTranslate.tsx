'use client';

/**
 * Screen texts of the admin and the client dashboard in the chosen language.
 * Every English screen text that has a translation in /ui-i18n/<lang>.json is shown translated,
 * also texts that appear later (pop-ups, new rows). Names, numbers and what people typed are left as they are.
 */
import { useEffect } from 'react';

export const UI_LANGS: { code: string; native: string; rtl?: boolean }[] = [
  { code: 'en', native: 'English' },
  { code: 'ar', native: 'العربية', rtl: true },
  { code: 'ru', native: 'Русский' },
  { code: 'de', native: 'Deutsch' },
  { code: 'es', native: 'Español' },
  { code: 'fr', native: 'Français' },
  { code: 'tr', native: 'Türkçe' },
  { code: 'zh', native: '中文' },
  { code: 'hi', native: 'हिन्दी' },
  { code: 'ur', native: 'اردو', rtl: true },
  { code: 'fa', native: 'فارسی', rtl: true },
  { code: 'it', native: 'Italiano' },
  { code: 'pt', native: 'Português' },
  { code: 'nl', native: 'Nederlands' },
  { code: 'pl', native: 'Polski' },
  { code: 'id', native: 'Bahasa Indonesia' },
  { code: 'ja', native: '日本語' },
  { code: 'ko', native: '한국어' },
  { code: 'bn', native: 'বাংলা' },
  { code: 'uk', native: 'Українська' },
  { code: 'kk', native: 'Қазақша' },
];

const SKIP = 'script,style,textarea,code,pre,[contenteditable],[contenteditable="true"],.no-tr,[data-no-tr],iframe,select.no-tr';
const ATTRS = ['placeholder', 'title', 'aria-label'];

export function UiTranslate({ lang }: { lang: string }) {
  useEffect(() => {
    if (!lang || lang === 'en') return;
    let stop = false;
    let mo: MutationObserver | null = null;
    fetch(`/ui-i18n/${lang}.json`)
      .then((r) => (r.ok ? r.json() : {}))
      .then((dict: Record<string, string>) => {
        if (stop || !dict) return;
        const tr = (s: string | null) => {
          if (!s) return null;
          const k = s.trim();
          if (!k || k.length > 400) return null;
          const v = dict[k] || dict[k.replace(/\s+/g, ' ')];
          if (!v || v === k) return null;
          return s.replace(k, v);
        };
        const textNode = (n: Text) => {
          const p = n.parentElement;
          if (!p || p.closest(SKIP)) return;
          const v = tr(n.nodeValue);
          if (v !== null) n.nodeValue = v;
        };
        const el = (e: Element) => {
          if (e.closest(SKIP)) return;
          for (const a of ATTRS) {
            const v = tr(e.getAttribute(a));
            if (v !== null) e.setAttribute(a, v);
          }
          if (e.tagName === 'OPTION' && e.childNodes.length === 1 && e.firstChild?.nodeType === 3) textNode(e.firstChild as Text);
        };
        const walk = (root: Node) => {
          if (root.nodeType === 3) return textNode(root as Text);
          if (root.nodeType !== 1) return;
          const r = root as Element;
          if (r.closest(SKIP)) return;
          el(r);
          const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
          let n: Node | null;
          while ((n = w.nextNode())) {
            if (n.nodeType === 3) textNode(n as Text);
            else el(n as Element);
          }
        };
        walk(document.body);
        mo = new MutationObserver((ms) => {
          for (const m of ms) {
            if (m.type === 'characterData') textNode(m.target as Text);
            else if (m.type === 'attributes') el(m.target as Element);
            else m.addedNodes.forEach(walk);
          }
        });
        mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
      })
      .catch(() => {});
    return () => {
      stop = true;
      mo?.disconnect();
    };
  }, [lang]);
  return null;
}

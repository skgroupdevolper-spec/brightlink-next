'use client';

/**
 * Header, footer and drop-down menus as fields: every text, link and picture of the HTML gets its own box.
 * The HTML is read once (per `version`), changed in place and written back on every change, so nothing else in it moves.
 */
import { useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Image as ImageIcon, Link2, Trash2, Type } from 'lucide-react';
import { ImageInput } from './MediaPicker';

type Item =
  | { kind: 'text'; node: Text; el: Element }
  | { kind: 'link'; el: HTMLAnchorElement; texts: Text[] }
  | { kind: 'image'; el: HTMLImageElement }
  | { kind: 'attr'; el: Element; attr: string; label: string };
type Group = { title: string; items: Item[] };

const SKIP = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'svg', 'SVG', 'NOSCRIPT', 'TEXTAREA', 'SELECT']);
const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

function ownTexts(el: Element): Text[] {
  const out: Text[] = [];
  const walk = (n: Node) => {
    for (const c of Array.from(n.childNodes)) {
      if (c.nodeType === 3) {
        if (clean(c.nodeValue || '')) out.push(c as Text);
      } else if (c.nodeType === 1 && !SKIP.has((c as Element).tagName)) walk(c);
    }
  };
  walk(el);
  return out;
}

function parse(html: string, label: (title: string) => string): { root: HTMLElement; groups: Group[] } {
  const doc = new DOMParser().parseFromString('<!doctype html><html><body>' + html + '</body></html>', 'text/html');
  const root = doc.body;
  const groups: Group[] = [{ title: label(''), items: [] }];
  const cur = () => groups[groups.length - 1];
  const start = (t: string) => {
    if (!cur().items.length) cur().title = label(t);
    else groups.push({ title: label(t), items: [] });
  };
  const walk = (n: Element) => {
    for (const c of Array.from(n.childNodes)) {
      if (c.nodeType === 3) {
        if (clean(c.nodeValue || '') && !(n.closest('a'))) cur().items.push({ kind: 'text', node: c as Text, el: n });
        continue;
      }
      if (c.nodeType !== 1) continue;
      const el = c as Element;
      if (SKIP.has(el.tagName)) continue;
      // a heading starts a new group (footer columns, drop-down sections)
      if (/^H[1-4]$/.test(el.tagName) && clean(el.textContent || '')) start(clean(el.textContent || ''));
      // the main menu: one group
      if (el.tagName === 'NAV') start(el.getAttribute('aria-label') === 'Main' ? 'Main menu' : clean(el.getAttribute('aria-label') || 'Menu'));
      if (el.tagName === 'A') {
        cur().items.push({ kind: 'link', el: el as HTMLAnchorElement, texts: ownTexts(el) });
        el.querySelectorAll('img').forEach((im) => cur().items.push({ kind: 'image', el: im as HTMLImageElement }));
        continue;
      }
      if (el.tagName === 'IMG') {
        cur().items.push({ kind: 'image', el: el as HTMLImageElement });
        continue;
      }
      if (el.tagName === 'INPUT' && el.getAttribute('placeholder')) cur().items.push({ kind: 'attr', el, attr: 'placeholder', label: 'Box hint' });
      if (el.tagName === 'BUTTON' && el.getAttribute('aria-label') && !clean(el.textContent || '')) cur().items.push({ kind: 'attr', el, attr: 'aria-label', label: 'Button name (screen readers)' });
      walk(el);
    }
  };
  walk(root);
  return { root, groups: groups.filter((g) => g.items.length) };
}

/** the element to copy, move or remove for a link: its list item when the link is the only thing in it */
function unitOf(a: Element): Element {
  const li = a.closest('li');
  if (li && li.querySelectorAll('a').length === 1) return li;
  return a;
}

export function ChromeFields({ html, version, onChange, groupLabel }: { html: string; version: string | number; onChange: (html: string) => void; groupLabel?: (title: string) => string }) {
  const [, setTick] = useState(0);
  const htmlRef = useRef(html);
  htmlRef.current = html;
  // read the HTML again only when a new one is loaded (another tab, language, menu, or after Save / Original)
  const parsed = useMemo(() => parse(htmlRef.current, groupLabel || ((t) => t || 'General')), [version]); // eslint-disable-line react-hooks/exhaustive-deps
  const [reparse, setReparse] = useState(0);
  const data = useMemo(() => (reparse ? parse(parsed.root.innerHTML, groupLabel || ((t) => t || 'General')) : parsed), [parsed, reparse]); // eslint-disable-line react-hooks/exhaustive-deps
  const [q, setQ] = useState('');
  const commit = (structural = false) => {
    onChange(data.root.innerHTML);
    if (structural) setReparse((x) => x + 1);
    else setTick((x) => x + 1);
  };
  const setText = (t: Text, v: string) => {
    const old = t.nodeValue || '';
    const lead = old.match(/^\s*/)![0];
    const tail = old.match(/\s*$/)![0];
    t.nodeValue = lead + v + tail;
    commit();
  };
  const ql = q.trim().toLowerCase();
  const show = (it: Item) => {
    if (!ql) return true;
    const s = it.kind === 'text' ? it.node.nodeValue : it.kind === 'link' ? it.el.textContent + ' ' + it.el.getAttribute('href') : it.kind === 'image' ? it.el.getAttribute('src') + ' ' + it.el.getAttribute('alt') : it.el.getAttribute(it.attr);
    return (s || '').toLowerCase().includes(ql);
  };
  const box = 'admin-input !py-1.5 text-sm';
  return (
    <div className="space-y-4">
      <input className="admin-input text-sm" placeholder="Find a text, link or picture…" value={q} onChange={(e) => setQ(e.target.value)} />
      {data.groups.map((g, gi) => {
        const items = g.items.filter(show);
        if (!items.length) return null;
        return (
          <details key={gi + ':' + reparse} open={gi < 3 || !!ql} className="rounded-2xl bg-white ring-1 ring-gray-200">
            <summary className="cursor-pointer select-none px-4 py-3 text-sm font-bold">
              {g.title} <span className="ml-1 text-xs font-normal text-gray-400">{items.length}</span>
            </summary>
            <div className="space-y-2 border-t border-gray-100 p-3">
              {items.map((it, i) => {
                if (it.kind === 'text') {
                  const v = clean(it.node.nodeValue || '');
                  return (
                    <label key={i} className="flex items-start gap-2">
                      <Type className="mt-2.5 h-4 w-4 shrink-0 text-gray-400" />
                      {v.length > 70 ? (
                        <textarea className={box + ' min-h-[70px]'} value={v} onChange={(e) => setText(it.node, e.target.value)} />
                      ) : (
                        <input className={box} value={v} onChange={(e) => setText(it.node, e.target.value)} />
                      )}
                    </label>
                  );
                }
                if (it.kind === 'image') {
                  return (
                    <div key={i} className="flex items-start gap-2 rounded-xl bg-gray-50 p-2">
                      <ImageIcon className="mt-2.5 h-4 w-4 shrink-0 text-gray-400" />
                      <div className="grid flex-1 gap-2">
                        <ImageInput
                          value={it.el.getAttribute('src') || ''}
                          onChange={(v) => {
                            it.el.setAttribute('src', v);
                            it.el.removeAttribute('srcset');
                            commit();
                          }}
                        />
                        <input
                          className={box}
                          placeholder="Picture description (alt)"
                          value={it.el.getAttribute('alt') || ''}
                          onChange={(e) => {
                            it.el.setAttribute('alt', e.target.value);
                            commit();
                          }}
                        />
                      </div>
                    </div>
                  );
                }
                if (it.kind === 'attr') {
                  return (
                    <label key={i} className="flex items-center gap-2 text-xs text-gray-500">
                      <span className="w-40 shrink-0">{it.label}</span>
                      <input
                        className={box}
                        value={it.el.getAttribute(it.attr) || ''}
                        onChange={(e) => {
                          it.el.setAttribute(it.attr, e.target.value);
                          commit();
                        }}
                      />
                    </label>
                  );
                }
                const a = it.el;
                const unit = unitOf(a);
                return (
                  <div key={i} className="rounded-xl bg-gray-50 p-2 ring-1 ring-gray-100">
                    <div className="flex items-center gap-2">
                      <Link2 className="h-4 w-4 shrink-0 text-gold" />
                      <div className="grid flex-1 gap-2 md:grid-cols-2">
                        {it.texts.length ? (
                          it.texts.map((t, j) => <input key={j} className={box + ' font-semibold'} value={clean(t.nodeValue || '')} onChange={(e) => setText(t, e.target.value)} />)
                        ) : (
                          <input
                            className={box}
                            placeholder="Link name (screen readers)"
                            value={a.getAttribute('aria-label') || ''}
                            onChange={(e) => {
                              a.setAttribute('aria-label', e.target.value);
                              commit();
                            }}
                          />
                        )}
                        <input
                          className={box + ' font-mono text-xs'}
                          placeholder="/en/page or https://…"
                          value={a.getAttribute('href') || ''}
                          onChange={(e) => {
                            a.setAttribute('href', e.target.value);
                            commit();
                          }}
                        />
                      </div>
                      <div className="flex shrink-0 items-center">
                        <button type="button" title="Move up" className="rounded p-1 text-gray-500 hover:bg-white" disabled={!unit.previousElementSibling} onClick={() => { unit.parentNode!.insertBefore(unit, unit.previousElementSibling); commit(true); }}>
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button type="button" title="Move down" className="rounded p-1 text-gray-500 hover:bg-white" disabled={!unit.nextElementSibling} onClick={() => { unit.parentNode!.insertBefore(unit.nextElementSibling!, unit); commit(true); }}>
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button type="button" title="Add a link like this one below it" className="rounded p-1 text-gray-500 hover:bg-white" onClick={() => { unit.after(unit.cloneNode(true)); commit(true); }}>
                          <Copy className="h-4 w-4" />
                        </button>
                        <button type="button" title="Remove" className="rounded p-1 text-red-500 hover:bg-red-50" onClick={() => { unit.remove(); commit(true); }}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </details>
        );
      })}
    </div>
  );
}

#!/usr/bin/env python3
"""Menus, mobile menu, language list, popups and form texts of brightlink.ae -> site/public/<lang>/_bl-ui/index.html

Input: the capture-ui folder (ui.json), the capture folder (server-html/<lang>/index.html: the website's own texts)
and, when there, the capture-forms folder (forms.json). The page holds <template> parts that /bl-site.js shows when a
visitor opens a menu or popup, so they look exactly like the website's own. Added languages get the English page,
translated by the server like every other page.

Usage: python3 -I scripts/bl/import-ui.py <capture-ui> <capture> <site/public> [<capture-forms>] [<sections folder>] [<capture-mobile>]
(sections folder: <lang>.json from the capture-sections-<lang> branches; each page's parts go to /<lang>/_bl-ui/p/<page>)
"""
import html as H, json, os, re, sys, urllib.parse

ui_dir, cap_dir, out = sys.argv[1], sys.argv[2], sys.argv[3]
forms_dir = sys.argv[4] if len(sys.argv) > 4 else ''
sec_dir = sys.argv[5] if len(sys.argv) > 5 else ''
mob_dir = sys.argv[6] if len(sys.argv) > 6 else ''
tabs_dir = sys.argv[7] if len(sys.argv) > 7 else ''
norm = lambda t: ' '.join((t or '').split())[:60]
LANGS = ['en', 'ar', 'ru', 'de', 'es', 'fr', 'tr', 'zh']
# texts the script needs (form messages, cookie notice, language list)
NS = ['leadForm', 'consultationBanner', 'consultationCta', 'cookieBanner', 'localeSwitch', 'contact', 'feedbackPopup', 'faq', 'calculatorLauncher', 'guidance']

def unimg(m):
    q = urllib.parse.parse_qs(urllib.parse.urlparse(m.group(0).replace('&amp;', '&')).query)
    u = (q.get('url') or [''])[0]
    return u if u.startswith('/') else m.group(0)

def fix_srcset(m):
    seen, keep = set(), []
    for p in [p.strip() for p in m.group(2).split(',') if p.strip()]:
        u = p.split(' ')[0]
        if u not in seen:
            seen.add(u); keep.append(p)
    return m.group(1) + ', '.join(keep) + m.group(3)

def clean(h):
    h = re.sub(r'/_next/image\?url=[^"\s,]+', unimg, h)
    h = re.sub(r'(srcSet="|srcset=")([^"]*)(")', fix_srcset, h)
    return h.replace('/_next/static/', '/bl/_next/static/')

def messages(lang):
    f = os.path.join(cap_dir, 'server-html', lang, 'index.html')
    if not os.path.exists(f):
        return {}
    s = open(f, encoding='utf-8').read()
    raw = ''.join(json.loads('"' + c + '"') for c in re.findall(r'self\.__next_f\.push\(\[1,"(.*?)"\]\)', s, re.S))
    j = raw.find('"messages":{')
    if j < 0:
        return {}
    st, d, q, e = j + 11, 0, False, False
    for k in range(st, len(raw)):
        ch = raw[k]
        if q:
            if e: e = False
            elif ch == '\\': e = True
            elif ch == '"': q = False
        elif ch == '"': q = True
        elif ch == '{': d += 1
        elif ch == '}':
            d -= 1
            if d == 0:
                return json.loads(raw[st:k + 1])
    return {}

def flat(o, pre=''):
    for k, v in (o.items() if isinstance(o, dict) else enumerate(o)):
        key = pre + str(k)
        if isinstance(v, (dict, list)):
            yield from flat(v, key + '.')
        elif isinstance(v, str):
            yield key, v

def form_sig(h):
    m = re.search(r'<form([^>]*)>([\s\S]*?)</form>', h)
    if not m:
        return ''
    c = re.search(r'class="([^"]*)"', m.group(1))
    n = len(re.findall(r'<input(?![^>]*type="hidden")', m.group(2))) + len(re.findall(r'<(?:select|textarea)\b', m.group(2)))
    return H.unescape(c.group(1) if c else '') + '|' + str(n)

ui = json.load(open(os.path.join(ui_dir, 'ui.json'), encoding='utf-8'))
forms = json.load(open(os.path.join(forms_dir, 'forms.json'), encoding='utf-8')) if forms_dir and os.path.exists(os.path.join(forms_dir, 'forms.json')) else []
for lang in LANGS:
    parts = {}
    for x in ui:
        if x.get('lang') != lang or 'button' not in x:
            continue
        b = x['button']
        for p in x.get('parts', []):
            if p['how'] == 'controls' and b['controls'] and not re.search(r'-[qa]-\d+$|_-$', b['controls']) and '_R_daujivb_' not in b['controls'] and '_R_35' not in b['controls']:
                if (b['controls'] == 'mobile-nav') == (x['view'] == 'mobile'):
                    parts.setdefault('ctl:' + b['controls'], p['html'])
            elif p['how'] == 'listbox' and b.get('popup') == 'listbox' and x['view'] == 'desktop':
                parts.setdefault('langs', p['html'])
            elif p['how'] == 'dialog' and x['view'] == 'desktop' and 'fb-title' not in p['html'][:400] and 'aria-modal="true"' in p['html'][:200]:
                # the fee calculators popup, in every language (recognised by its shape, not by its English name)
                parts.setdefault('calc', p['html'])
            elif p['how'] == 'dialog' and x['view'] == 'desktop' and 'fb-title' in p['html'][:400]:
                parts.setdefault('feedback', p['html'])
    # forms: how each kind of form looks with missing fields, sending, sent and failed (the whole section)
    for fr in forms:
        if fr.get('lang') != lang or 'states' not in fr:
            continue
        sig = form_sig(fr['states'].get('start', ''))
        if not sig:
            continue
        for st, h in fr['states'].items():
            if h and st in ('missing', 'sending', 'sent', 'failed') and h != fr['states'].get('start'):
                parts.setdefault(f'form:{sig}:{st}', h)
    if mob_dir and os.path.exists(os.path.join(mob_dir, 'mobile.json')):
        for r in json.load(open(os.path.join(mob_dir, 'mobile.json'), encoding='utf-8')):
            if r.get('lang') == lang and r.get('step') == 'sub' and r.get('html'):
                parts['mob:' + str(r['button'])] = r['html']
    # page sections after a tab or choice is pressed: one small page per website page
    if sec_dir and os.path.exists(os.path.join(sec_dir, lang + '.json')):
        per = {}
        for r in json.load(open(os.path.join(sec_dir, lang + '.json'), encoding='utf-8')):
            if 'html' not in r:
                continue
            key = re.sub(r'^/' + lang, '', r['page']) or ''
            per.setdefault(key, {}).setdefault(f'sec:{r["section"]}:{norm(r["text"])}', r['html'])
        if tabs_dir and os.path.exists(os.path.join(tabs_dir, lang + '.json')):
            for r in json.load(open(os.path.join(tabs_dir, lang + '.json'), encoding='utf-8')):
                if r.get('html'):
                    key = re.sub(r'^/' + lang, '', r['page']) or ''
                    per.setdefault(key, {}).setdefault(f'tab:{r["list"]}:{r["depth"]}:{norm(r["text"])}' + (f'|{norm(r["ctx"])}' if r.get('ctx') else ''), r['html'])
        for key, ps in per.items():
            b2 = ''.join(f'<template data-ui="{H.escape(k)}">{clean(v)}</template>' for k, v in sorted(ps.items()))
            dst = os.path.join(out, lang, '_bl-ui', 'p' + key, 'index.html')
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            open(dst, 'w', encoding='utf-8').write(f'<!DOCTYPE html><html lang="{lang}"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>ui</title></head><body>{b2}</body></html>')
    msg = messages(lang)
    texts = ''.join(f'<i data-k="{H.escape(k)}">{H.escape(v)}</i>' for ns in NS if ns in msg for k, v in flat(msg[ns], ns + '.'))
    body = ''.join(f'<template data-ui="{H.escape(k)}">{clean(v)}</template>' for k, v in sorted(parts.items()))
    body += f'<template data-ui="msg">{texts}</template>'
    page = f'<!DOCTYPE html><html lang="{lang}"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>ui</title></head><body>{body}</body></html>'
    dst = os.path.join(out, lang, '_bl-ui', 'index.html')
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    open(dst, 'w', encoding='utf-8').write(page)
    print(lang, len(parts), 'parts', len(texts) // 1000, 'k texts')

"""Visa / service data for the Apply form, read from the website's own pages (every language):
requirements & eligibility, documents you will need, how it works (steps) and before you proceed.
Writes site/public/bl/apply/<lang>.json  ->  { "<page path>": {...} }"""
import html as H, json, os, re, sys

ROOT = 'site/public'
LANGS = ['en', 'ar', 'ru', 'de', 'es', 'fr', 'tr', 'zh']

def txt(s):
    s = re.sub(r'<svg.*?</svg>', '', s, flags=re.S)
    s = re.sub(r'<!--.*?-->', '', s, flags=re.S)
    s = re.sub(r'<[^>]+>', ' ', s)
    return re.sub(r'\s+', ' ', H.unescape(s)).strip()

def sections(h):
    m = h.find('<main')
    body = h[m:] if m >= 0 else h
    out, i = [], 0
    while True:
        a = body.find('<section', i)
        if a < 0: break
        # matching </section> (sections can nest)
        dep, j = 0, a
        while True:
            n1 = body.find('<section', j + 1); n2 = body.find('</section>', j + 1)
            if n2 < 0: n2 = len(body); break
            if 0 <= n1 < n2: dep += 1; j = n1
            elif dep: dep -= 1; j = n2
            else: break
        out.append(body[a:n2 + 10]); i = n2 + 10
    return out

def kind_of(sec_en):
    if 'Requirements &amp; eligibility' in sec_en: return 'req'
    if 'id="process"' in sec_en: return 'steps'
    if 'Documents you will need' in sec_en: return 'docs'
    if 'Before you proceed' in sec_en: return 'notes'
    return None

def parse(kind, s):
    if kind == 'req':
        cards = []
        for c in re.split(r'(?=<span[^>]*>\s*0\d\s*</span>\s*<h3)', s)[1:]:
            t = re.search(r'<h3[^>]*>(.*?)</h3>', c, re.S)
            items = [txt(x) for x in re.findall(r'<li[^>]*>(.*?)</li>', c, re.S)]
            p = re.search(r'<p[^>]*>(.*?)</p>', c, re.S)
            cards.append({'t': txt(t.group(1)) if t else '', 'items': [x for x in items if x], 'text': txt(p.group(1)) if p and not items else ''})
        return cards
    if kind == 'docs':
        return [txt(x) for x in re.findall(r'<label[^>]*>\s*<input[^>]*type="checkbox"[^>]*>(.*?)</label>', s, re.S) if txt(x)]
    if kind == 'steps':
        return [{'t': txt(a), 'd': txt(b)} for a, b in re.findall(r'<li[^>]*>.*?<h3[^>]*>(.*?)</h3>\s*<p[^>]*>(.*?)</p>', s, re.S)]
    if kind == 'notes':
        return [{'t': txt(a), 'd': txt(b)} for a, b in re.findall(r'<h3[^>]*>(.*?)</h3>\s*<p[^>]*>(.*?)</p>', s, re.S)]

def page_paths():
    for dp, dn, fn in os.walk(os.path.join(ROOT, 'en')):
        if '_bl-ui' in dp: continue
        if 'index.html' in fn:
            p = dp[len(ROOT) + 3:] or '/'
            yield p

def main():
    data = {l: {} for l in LANGS}
    for p in sorted(page_paths()):
        en = open(os.path.join(ROOT, 'en', p.strip('/'), 'index.html')).read()
        secs = sections(en)
        kinds = [kind_of(s) for s in secs]
        if 'steps' not in kinds and 'req' not in kinds: continue
        h1 = re.search(r'<h1[^>]*>(.*?)</h1>', en, re.S)
        for l in LANGS:
            f = os.path.join(ROOT, l, p.strip('/'), 'index.html')
            if not os.path.exists(f): continue
            h = open(f).read()
            ls = sections(h)
            if len(ls) != len(secs): ls = secs if l == 'en' else ls
            item = {'title': txt(re.search(r'<h1[^>]*>(.*?)</h1>', h, re.S).group(1)) if re.search(r'<h1', h) else ''}
            for i, k in enumerate(kinds):
                if k and i < len(ls):
                    v = parse(k, ls[i])
                    if v: item[k] = v
            if len(item) > 1: data[l][p] = item
    # Golden Visa routes with their own Conditions / Documents / Steps tabs (the Dubai page)
    for l in LANGS:
        for dp, dn, fn in os.walk(os.path.join(ROOT, l, '_bl-ui', 'p')):
            if 'index.html' not in fn: continue
            h = open(os.path.join(dp, 'index.html')).read()
            if '-steps"' not in h: continue
            page = dp[len(os.path.join(ROOT, l, '_bl-ui', 'p')):] or '/'
            routes = {}
            for m in re.finditer(r'<template data-ui="(tab:[^"]+)">(.*?)</template>', h, re.S):
                body = m.group(2)
                if 'role="tabpanel"' not in body: continue
                name = re.search(r'<h3[^>]*>(.*?)</h3>', body, re.S)
                sel = re.search(r'aria-labelledby="[^"]*-(conditions|documents|steps)"', body)
                if not name or not sel: continue
                name = txt(name.group(1))
                r = routes.setdefault(name, {'name': name})
                tag = re.search(r'<span[^>]*>([^<]{2,40})</span>\s*<h3', body)
                if tag: r['tag'] = txt(tag.group(1))
                fee = re.search(r'<p[^>]*>([^<]*<strong[^>]*>[^<]*</strong>)</p>', body)
                if fee: r['fee'] = txt(fee.group(1))
                panel = body[body.find('role="tabpanel"'):]
                note = re.search(r'</(?:ul|ol)>\s*<div[^>]*>\s*<p[^>]*>(.*?)</p>', panel, re.S)
                if note: r['note'] = txt(note.group(1))
                k = sel.group(1)
                if k == 'conditions':
                    r['conditions'] = [txt(x) for x in re.findall(r'<li[^>]*>(.*?)</li>', panel, re.S)]
                elif k == 'steps':
                    r['steps'] = [{'t': txt(x), 'd': ''} for x in re.findall(r'<li[^>]*>\s*<span[^>]*>\d+</span>\s*<div[^>]*>(.*?)</div>', panel, re.S)]
                else:
                    groups = []
                    for g in re.split(r'(?=<p[^>]*>[^<]+</p>\s*<ul)', panel)[1:]:
                        gt = re.match(r'<p[^>]*>([^<]+)</p>', g)
                        items = []
                        for it in re.findall(r'<label[^>]*>.*?</label>', g.split('</ul>')[0], re.S):
                            sp = [txt(x) for x in re.findall(r'<span[^>]*>([^<]+)</span>', it)]
                            if sp: items.append({'t': sp[0], 'd': ' '.join(sp[1:])})
                        if items: groups.append({'t': txt(gt.group(1)) if gt else '', 'items': items})
                    if not groups:
                        ul = panel.split('</ul>')[0]
                        items = []
                        for it in re.findall(r'<label[^>]*>.*?</label>', ul, re.S):
                            sp = [txt(x) for x in re.findall(r'<span[^>]*>([^<]+)</span>', it)]
                            if sp: items.append({'t': sp[0], 'd': ' '.join(sp[1:])})
                        if items: groups = [{'t': '', 'items': items}]
                    r['documents'] = groups
            rs = [r for r in routes.values() if r.get('conditions') or r.get('documents')]
            if rs:
                data[l].setdefault(page, {'title': ''})['routes'] = rs
    # Family visa: who you sponsor (spouse, children, parents, newborn), each with its conditions and document list
    def doc_items(block):
        out = []
        for it in re.findall(r'<label[^>]*>.*?</label>', block, re.S):
            sp = [txt(x) for x in re.findall(r'<span[^>]*>([^<]+)</span>', it)]
            if sp: out.append({'t': sp[0], 'd': ' '.join(sp[1:])})
        return out
    for l in LANGS:
        f = os.path.join(ROOT, l, 'uae-golden-visa', 'family-visa', 'index.html')
        if not os.path.exists(f): continue
        h = open(f).read()
        routes = []
        for m in re.finditer(r'<button[^>]*aria-controls="([^"]*-p-\d+)"[^>]*>(.*?)</button>', h, re.S):
            spans = [txt(x) for x in re.findall(r'<span[^>]*>((?:[^<]|<!--.*?-->)+)</span>', m.group(2))]
            spans = [x for x in spans if x]
            if not spans: continue
            a = h.find('id="' + m.group(1) + '"')
            ul = h[a:h.find('</ul>', a)]
            fee = ' '.join(spans[2:4]) if len(spans) >= 4 else ''
            routes.append({'name': spans[0], 'tag': spans[1] if len(spans) > 1 else '', 'fee': fee, 'conditions': [txt(x) for x in re.findall(r'<li[^>]*>(.*?)</li>', ul, re.S)]})
        # documents: the "tick what you have" list of each application type (first one on the page, the others pressed)
        tl = re.search(r'<div role="tablist"[^>]*>(.*?)</div>\s*<div[^>]*>\s*<ul[^>]*>(.*?)</ul>', h, re.S)
        if tl and routes:
            tabs = [txt(x) for x in re.findall(r'<button[^>]*role="tab"[^>]*>(.*?)</button>', tl.group(1), re.S)]
            lists = {tabs[0]: doc_items(tl.group(2))} if tabs else {}
            uf = os.path.join(ROOT, l, '_bl-ui', 'p', 'uae-golden-visa', 'family-visa', 'index.html')
            if os.path.exists(uf):
                u = open(uf).read()
                for m in re.finditer(r'<template data-ui="tab:[^"]*">(.*?)</template>', u, re.S):
                    b = m.group(1)
                    sel = re.search(r'<button[^>]*role="tab"[^>]*aria-selected="true"[^>]*>(.*?)</button>', b, re.S)
                    if not sel or 'type="checkbox"' not in b: continue
                    name = txt(sel.group(1))
                    if name in tabs and name not in lists:
                        ul = re.search(r'</div>\s*<div[^>]*>\s*<ul[^>]*>(.*?)</ul>', b[b.find('role="tablist"'):], re.S)
                        if ul: lists[name] = doc_items(ul.group(1))
            for i, r in enumerate(routes):
                key = tabs[i] if i < len(tabs) else None
                if key and lists.get(key): r['documents'] = [{'t': '', 'items': lists[key]}]
        notes = [{'t': txt(c) + ' · ' + txt(a), 'd': txt(b)} for c, a, b in re.findall(r'<p[^>]*data-bl-count[^>]*>(.*?)</p>\s*<div[^>]*>\s*<h3[^>]*>(.*?)</h3>\s*<p[^>]*>(.*?)</p>', h, re.S)]
        if routes:
            item = data[l].setdefault('/uae-golden-visa/family-visa', {'title': txt(re.search(r'<h1[^>]*>(.*?)</h1>', h, re.S).group(1)) if re.search(r'<h1', h) else ''})
            item['routes'] = routes
            if notes: item['notes'] = notes
    os.makedirs(os.path.join(ROOT, 'bl', 'apply'), exist_ok=True)
    for l in LANGS:
        json.dump(data[l], open(os.path.join(ROOT, 'bl', 'apply', l + '.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
        print(l, len(data[l]))

main()

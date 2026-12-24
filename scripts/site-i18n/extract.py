"""Every text of the English pages (the same pieces the server translates: text between tags, and
alt / title / placeholder / page descriptions) -> scripts/site-i18n/strings.json"""
import html, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
EN = os.environ.get('EN_DIR') or os.path.join(ROOT, 'site/public/en')
TOK = re.compile(r'(<!--[\s\S]*?-->|<script[\s\S]*?</script>|<style[\s\S]*?</style>|<[^>]+>)', re.I)
import collections
segs = set()
freq = collections.Counter()
# a site whose English pages sit at the top with the languages in folders beside them: SKIP_DIRS=ar,de,...
SKIP = set(x for x in os.environ.get('SKIP_DIRS', '').split(',') if x)
for d, dirs, fs in os.walk(EN):
    if d == EN:
        dirs[:] = [x for x in dirs if x not in SKIP]
    for f in fs:
        if not f.endswith('.html'):
            continue
        h = open(os.path.join(d, f)).read()
        before = set(segs)
        seen_here = set()
        for t in TOK.split(h):
            if not t:
                continue
            if t[0] == '<':
                if re.match(r'<(script|style|!--)', t, re.I):
                    continue
                for a, v in re.findall(r'\b(alt|title|placeholder|content|aria-label)="([^"]*)"', t):
                    v = html.unescape(v).strip()
                    if a == 'content' and not re.match(r'<meta[^>]+(name="description"|property="og:(title|description)"|name="twitter:(title|description)")', t):
                        continue
                    if re.search('[A-Za-z]{3}', v) and not v.startswith(('http', '/', '#')) and '{{' not in v:
                        segs.add(v); seen_here.add(v)
            else:
                c = html.unescape(t.strip())
                # page-template placeholders ("{{ s.t }}") are code, not text: translating them breaks the page
                if c and re.search('[A-Za-z]{2}', c) and len(c) < 4000 and '{{' not in c and '}}' not in c:
                    v = re.sub(r'\s+', ' ', c) if '\n' in c else c
                    segs.add(v); seen_here.add(v)
        freq.update(seen_here)
# texts the page scripts write in the browser (public/blc/i18n-keys.json) are translated too
try:
    for v in json.load(open(os.path.join(ROOT, 'public/blc/i18n-keys.json'))):
        if v and re.search('[A-Za-z]{2}', v):
            segs.add(v); freq[v] += 1
except FileNotFoundError:
    pass
# reviewers' initials (the round badges in the review cards) are never translated: "GU" stays "GU"
try:
    _rv = open(os.path.join(ROOT, 'public/blc/reviews.js')).read()
    _nm = re.findall(r"\bn: '((?:[^'\\]|\\.)*)'", _rv) + re.findall(r'"([^"]+)"', _rv[_rv.find('rated:'):_rv.find(']', _rv.find('rated:'))])
    for _n in _nm:
        _w = re.sub(r'[^\w ]', '', _n).strip().split()
        segs.discard(''.join(x[0] for x in _w[:2]).upper())
except FileNotFoundError:
    pass
# texts on many pages first (menu, footer, buttons), then short before long
out = sorted(segs, key=lambda x: (-freq[x], len(x), x))
json.dump(out, open(os.environ.get('STRINGS_OUT') or os.path.join(ROOT, 'scripts/site-i18n/strings.json'), 'w'), ensure_ascii=False, indent=0)
print('texts', len(out), 'characters', sum(len(s) for s in out))

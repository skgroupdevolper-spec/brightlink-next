"""Every text of the admin and the client dashboard screens (labels, buttons, headings, hints, messages)
-> scripts/admin-i18n/strings.json (English), translated once into the other website languages by .github/workflows/ui-i18n.yml"""
import glob, json, re
files = sorted(set(sum((glob.glob(g, recursive=True) for g in ['src/components/admin/**/*.tsx', 'src/app/(main)/admin/**/*.tsx', 'src/adgv/components/**/*.tsx', 'src/app/(portal)/**/*.tsx']), [])))
S = set()
for f in files:
    s = open(f).read()
    for m in re.finditer(r'>\s*([A-Za-z][^<>{}\n]{1,120}?)\s*<', s):
        S.add(m.group(1).strip())
    for m in re.finditer(r'\b(?:label|title|placeholder|text|hint|group|desc|description|empty|confirmText|aria-label|sub|note|help|kicker|tip|name|caption|msg|message)\s*[=:]\s*[\'"`]([A-Za-z][^\'"`\n{}$]{1,160})[\'"`]', s):
        S.add(m.group(1).strip())
    for m in re.finditer(r'\b(?:toast(?:\.\w+)?|confirmDialog|setErr|setMsg|alert)\(\s*[\'"`]([A-Za-z][^\'"`\n{}$]{1,200})[\'"`]', s):
        S.add(m.group(1).strip())
    for m in re.finditer(r"\[\s*'[a-z-]+'\s*,\s*'([A-Z][^'\n]{1,80})'\s*\]", s):
        S.add(m.group(1).strip())
# lower-case sub-lines and status names written as plain strings ('registered clients', 'Under Review')
for f in files:
    s = open(f).read()
    for m in re.finditer(r"\bsub:\s*'([a-z][^'\n]{3,80})'", s):
        S.add(m.group(1).strip())
for f in ['src/lib/constants.ts', 'src/lib/status.ts', 'src/lib/app-status.ts', 'src/lib/defaults.ts', 'src/lib/portal/config.ts']:
    try:
        for m in re.finditer(r"'([A-Z][a-z]+(?: [A-Za-z]+){0,3})'", open(f).read()):
            S.add(m.group(1))
    except FileNotFoundError:
        pass
# the dashboard's English dictionary (its own 10 translations stay; the other languages use these)
for f in ['src/adgv/lib/portal-i18n.ts', 'src/adgv/lib/portal-i18n-vs.ts', 'src/adgv/lib/client-status.ts', 'src/adgv/lib/stage-defs.ts']:
    try:
        s = open(f).read()
    except FileNotFoundError:
        continue
    if f.endswith('portal-i18n.ts'):
        s = s[s.find('export const EN'):s.find('export type Dict')]
    if f.endswith('portal-i18n-vs.ts'):
        s = s[s.find('"en"'):s.find('"ar"')]
    for m in re.finditer(r"'((?:[^'\\\n]|\\.){2,300})'|\"((?:[^\"\\\n]|\\.){2,300})\"", s):
        v = (m.group(1) or m.group(2) or '').replace("\\'", "'")
        if re.search(r'[A-Z]', v[:1]) and ' ' in v or re.fullmatch(r'[A-Z][a-z]+(?: [a-z&]+)*', v):
            S.add(v.strip())
S = sorted(x for x in S if re.search(r'[a-z]{2}', x) and not re.search(r'[=;]|=>|https?:|\.tsx|&&|\|\||^[a-z]+[A-Z]\w*$|className|^[a-z0-9_-]+$', x) and len(x) < 220)
json.dump(S, open('scripts/admin-i18n/strings.json', 'w'), ensure_ascii=False, indent=0)
print(len(S), 'texts from', len(files), 'files')

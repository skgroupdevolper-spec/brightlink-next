#!/usr/bin/env python3
"""Brightlink website copy -> site/public (the pages our server serves).

Input: a folder made by the capture workflow (pages/<lang>/..., assets/<host>/..., report.json, sitemap.xml).
Output: site/public/<lang>/<path>/index.html (same addresses as brightlink.ae), the site's pictures and files at
their own addresses (/images/..., /Brightlinklogo.png, ...), and the CSS/fonts under /bl/_next/static/...

Each page is the finished HTML the browser shows. The old React engine is taken out (its scripts would undo
changes made in the admin); our own small script (/bl-site.js) runs the menus, popups, forms and calculator.
Structured data for Google (JSON-LD) is kept.

Usage: python3 -I scripts/bl/import-site.py <capture folder> <site/public folder>
"""
import json, os, re, shutil, sys, urllib.parse

src, out = sys.argv[1], sys.argv[2]
HOST = 'brightlink.ae'
ASSETS = os.path.join(src, 'assets', HOST)
STATIC_PREFIX = '/bl/_next/static/'
TAGS = '<link rel="stylesheet" href="/bl-site.css?v=1"><script src="/bl-site.js?v=1" defer></script>'

def unimg(m):
    """/_next/image?url=%2Fimages%2Fx.png&w=640&q=75 -> /images/x.png"""
    q = urllib.parse.parse_qs(urllib.parse.urlparse(m.group(0).replace('&amp;', '&')).query)
    u = (q.get('url') or [''])[0]
    return u if u.startswith('/') else m.group(0)

def fix_srcset(m):
    parts = [p.strip() for p in m.group(2).split(',') if p.strip()]
    seen, keep = set(), []
    for p in parts:
        u = p.split(' ')[0]
        if u not in seen:
            seen.add(u); keep.append(p)
    return m.group(1) + ', '.join(keep) + m.group(3)

def convert(html):
    # scripts: keep JSON-LD only
    html = re.sub(r'<script(?![^>]*application/ld\+json)[^>]*>[\s\S]*?</script>', '', html)
    html = re.sub(r'<link[^>]*rel="(?:preload|modulepreload)"[^>]*as="script"[^>]*>', '', html)
    html = re.sub(r'<link[^>]*as="script"[^>]*rel="preload"[^>]*>', '', html)
    # optimised picture links -> the original picture
    html = re.sub(r'/_next/image\?url=[^"\s,]+', unimg, html)
    html = re.sub(r'(srcSet="|srcset=")([^"]*)(")', fix_srcset, html)
    # CSS, fonts and media of the old build
    html = html.replace('/_next/static/', STATIC_PREFIX)
    # our script and style, once
    if '/bl-site.js' not in html:
        html = html.replace('</head>', TAGS + '</head>', 1)
    return html

n_pages = 0
for root, _, files in os.walk(os.path.join(src, 'pages')):
    for f in files:
        if not f.endswith('.html'):
            continue
        rel = os.path.relpath(os.path.join(root, f), os.path.join(src, 'pages'))
        with open(os.path.join(root, f), encoding='utf-8') as fh:
            html = convert(fh.read())
        dst = os.path.join(out, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        with open(dst, 'w', encoding='utf-8') as fh:
            fh.write(html)
        n_pages += 1

# files of the site: /_next/static/* -> /bl/_next/static/*, everything else at its own address
n_files = 0
for root, _, files in os.walk(ASSETS):
    for f in files:
        full = os.path.join(root, f)
        rel = os.path.relpath(full, ASSETS)
        if rel.startswith('_next/image') or '__' in f:   # optimiser copies and query variants: the originals are used
            continue
        if rel.startswith('_next/static/'):
            if rel.endswith('.js'):
                continue                                  # the old engine is not used
            dst = os.path.join(out, 'bl', rel)
        else:
            dst = os.path.join(out, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        if rel.endswith('.css'):
            with open(full, encoding='utf-8', errors='ignore') as fh:
                css = fh.read().replace('/_next/static/', STATIC_PREFIX)
            with open(dst, 'w', encoding='utf-8') as fh:
                fh.write(css)
        else:
            shutil.copyfile(full, dst)
        n_files += 1

shutil.copyfile(os.path.join(src, 'sitemap.xml'), os.path.join(out, 'sitemap.xml'))
print(f'pages: {n_pages}, files: {n_files}')

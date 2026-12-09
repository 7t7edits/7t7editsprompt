#!/usr/bin/env python3
"""Generate one static page per reel: prompt/001/index.html, prompt/002/index.html ...

Why: these pages show the right title, description and thumbnail when a link
is pasted into Instagram DMs, WhatsApp, Telegram, etc., and they work even
if the visitor's browser has JavaScript off. The site ALSO works without
running this script (404.html redirects /prompt/005 to the app), so this is
a polish step. Re-run it whenever you add or edit reels:

    python tools/build_share_pages.py
"""
import html
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def esc(s):
    return html.escape(str(s), quote=True)


def clip(s, n):
    s = " ".join(str(s).split())
    return s if len(s) <= n else s[: n - 1].rstrip() + "…"


def absolute(site_url, path):
    if not path:
        return ""
    if path.startswith(("http://", "https://")):
        return path
    return site_url.rstrip("/") + "/" + path.lstrip("/") if site_url else path


def build(root=ROOT):
    site = json.loads((root / "data" / "site.json").read_text(encoding="utf-8"))
    reels = json.loads((root / "data" / "reels.json").read_text(encoding="utf-8"))
    template = (root / "index.html").read_text(encoding="utf-8")
    cats = {c["id"]: c["name"] for c in site["categories"]}
    url = site.get("siteUrl", "").strip()
    name = site["name"]
    published = [r for r in reels if r.get("published", True)]
    wanted = set()

    # point the template's relative links two levels up (prompt/NNN/)
    base = re.sub(r'(href|src)="(assets|data)/', r'\1="../../\2/', template)
    base = base.replace('href="./"', 'href="../../"')
    seo_re = re.compile(r"<!--SEO:START-->.*?<!--SEO:END-->", re.S)

    for r in published:
        rid = str(r["id"])
        wanted.add(rid)
        title = f"#{rid} {r['title']} | {name}"
        desc = clip(r.get("description") or r["prompt"], 155)
        page_url = absolute(url, f"prompt/{rid}/") if url else ""
        image = absolute(url, r.get("thumbnail") or "assets/og-image.png") if url else ("../../" + (r.get("thumbnail") or "assets/og-image.png") if not r.get("thumbnail", "").startswith("http") else r["thumbnail"])
        seo = [
            "<!--SEO:START-->",
            f"<title>{esc(title)}</title>",
            f'<meta name="description" content="{esc(desc)}">',
            f'<meta property="og:type" content="video.other">',
            f'<meta property="og:site_name" content="{esc(name)}">',
            f'<meta property="og:title" content="{esc(title)}">',
            f'<meta property="og:description" content="{esc(desc)}">',
            f'<meta property="og:image" content="{esc(image)}">',
            '<meta name="twitter:card" content="summary_large_image">',
        ]
        if page_url:
            seo.insert(3, f'<link rel="canonical" href="{esc(page_url)}">')
            seo.append(f'<meta property="og:url" content="{esc(page_url)}">')
        if r.get("video", "").startswith("http"):
            seo.append(f'<meta property="og:video" content="{esc(r["video"])}">')
        ld = {
            "@context": "https://schema.org",
            "@type": "CreativeWork",
            "name": r["title"],
            "identifier": f"#{rid}",
            "description": desc,
            "genre": cats.get(r["category"], r["category"]),
            "keywords": ", ".join(r.get("tags", [])),
            "datePublished": r.get("date", ""),
            "text": r["prompt"],
        }
        seo.append('<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False).replace("</", "<\\/") + "</script>")
        seo.append("<!--SEO:END-->")
        page = seo_re.sub(lambda _m: "\n".join(seo), base, count=1)
        ns = (
            '<noscript><section class="ns">'
            f"<h1>#{esc(rid)} {esc(r['title'])}</h1>"
            f"<p>{esc(r.get('description', ''))}</p>"
            f"<h2>PROMPT #{esc(rid)}</h2><pre>{esc(r['prompt'])}</pre>"
            "</section></noscript>"
        )
        page = page.replace("<!--NOSCRIPT-->", ns, 1)
        out = root / "prompt" / rid
        out.mkdir(parents=True, exist_ok=True)
        (out / "index.html").write_text(page, encoding="utf-8")

    # remove pages of reels that were unpublished/removed
    pdir = root / "prompt"
    if pdir.exists():
        for d in pdir.iterdir():
            if d.is_dir() and re.fullmatch(r"\d+", d.name) and d.name not in wanted:
                shutil.rmtree(d)

    # sitemap + robots (only useful once siteUrl is set)
    if url:
        u = url.rstrip("/") + "/"
        entries = [u] + [f"{u}prompt/{r['id']}/" for r in published]
        sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        for e in entries:
            sm += f"  <url><loc>{esc(e)}</loc></url>\n"
        (root / "sitemap.xml").write_text(sm + "</urlset>\n", encoding="utf-8")
        (root / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {u}sitemap.xml\n", encoding="utf-8")
    return len(published)


if __name__ == "__main__":
    n = build()
    print(f"Built {n} prompt page(s) in prompt/")
    sys.exit(0)

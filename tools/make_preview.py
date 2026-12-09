#!/usr/bin/env python3
"""Bundle the whole site into ONE self-contained HTML file for quick previews
(no server needed). Output: preview.html  (not used on GitHub Pages)."""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def build(out):
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "assets" / "style.css").read_text(encoding="utf-8")
    js = (ROOT / "assets" / "app.js").read_text(encoding="utf-8")
    fav = (ROOT / "assets" / "favicon.svg").read_text(encoding="utf-8").strip()
    data = {
        "site": json.loads((ROOT / "data" / "site.json").read_text(encoding="utf-8")),
        "reels": json.loads((ROOT / "data" / "reels.json").read_text(encoding="utf-8")),
    }
    from urllib.parse import quote
    html = html.replace('<link rel="stylesheet" href="assets/style.css">', f"<style>\n{css}\n</style>")
    html = html.replace('href="assets/favicon.svg"', f'href="data:image/svg+xml,{quote(fav)}"')
    html = re.sub(r'<link rel="apple-touch-icon"[^>]*>\n?', "", html)
    html = re.sub(r'<meta property="og:image"[^>]*>\n?', "", html)
    boot = "window.__DATA__=" + json.dumps(data, ensure_ascii=False).replace("</", "<\\/") + ";window.__HASHROUTE__=true;"
    html = html.replace(
        '<script src="assets/app.js" defer></script>',
        "<script>" + boot + "</script>\n<script>\n" + js.replace("</script", "<\\/script") + "\n</script>",
    )
    out.write_text(html, encoding="utf-8")


if __name__ == "__main__":
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "preview.html"
    build(target)
    print("Wrote", target)

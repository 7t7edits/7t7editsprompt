#!/usr/bin/env python3
"""Check data/reels.json before publishing.

Run:  python tools/validate.py
Exit code is 0 when everything is fine, 1 when there are errors.
Also scans the whole project for personal info (emails / phone numbers).
"""
import json
import re
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REQUIRED = ("id", "title", "category", "prompt")
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}")
PHONE_RE = re.compile(r"(?<![\w.])\+?\d[\d\s().-]{8,}\d(?![\w.])")
ALLOWED_EMAILS = {"41898282+github-actions[bot]@users.noreply.github.com"}
SCAN_EXT = {".html", ".js", ".css", ".json", ".md", ".txt", ".yml", ".yaml", ".py", ".xml", ".svg"}
SKIP_DIRS = {".git", "node_modules", "__pycache__"}


def load(root=ROOT):
    site = json.loads((root / "data" / "site.json").read_text(encoding="utf-8"))
    reels = json.loads((root / "data" / "reels.json").read_text(encoding="utf-8"))
    return site, reels


def check_reels(site, reels, root=ROOT):
    errors, warnings = [], []
    cats = {c["id"] for c in site.get("categories", [])}
    if not isinstance(reels, list):
        return ["data/reels.json must be a list [ ... ] of reels"], warnings
    seen = {}
    for idx, r in enumerate(reels):
        where = f"entry #{idx + 1}" + (f" (id {r.get('id')})" if isinstance(r, dict) and r.get("id") else "")
        if not isinstance(r, dict):
            errors.append(f"{where}: must be an object {{ ... }}")
            continue
        for k in REQUIRED:
            if not str(r.get(k, "")).strip():
                errors.append(f"{where}: missing '{k}'")
        rid = str(r.get("id", ""))
        if rid and not re.fullmatch(r"\d{3,}", rid):
            errors.append(f"{where}: id '{rid}' must be digits, at least 3 long (e.g. \"005\")")
        elif rid:
            n = int(rid)
            if n in seen:
                errors.append(f"{where}: DUPLICATE number #{rid} (also used by entry #{seen[n] + 1})")
            seen[n] = idx
        if r.get("category") and r["category"] not in cats:
            errors.append(f"{where}: unknown category '{r['category']}'. Use one of: {', '.join(sorted(cats))}")
        if r.get("date"):
            try:
                date.fromisoformat(r["date"])
            except ValueError:
                errors.append(f"{where}: date '{r['date']}' must look like 2026-12-31")
        else:
            warnings.append(f"{where}: no date (newest-first sorting works best with one)")
        for flag in ("trending", "published"):
            if flag in r and not isinstance(r[flag], bool):
                errors.append(f"{where}: '{flag}' must be true or false (no quotes)")
        if "tags" in r and not isinstance(r["tags"], list):
            errors.append(f"{where}: 'tags' must be a list like [\"a\", \"b\"]")
        v = r.get("video", "")
        if v:
            if v.startswith(("http://", "https://")):
                if v.startswith("http://"):
                    warnings.append(f"{where}: video uses http:// (browsers may block it). Use https://")
            else:
                p = root / v
                if not p.exists():
                    errors.append(f"{where}: video file '{v}' not found")
                elif p.stat().st_size > 20 * 1024 * 1024:
                    errors.append(f"{where}: video '{v}' is over 20 MB. Host large videos externally and paste the URL instead")
        elif r.get("published", True):
            warnings.append(f"{where}: no video yet (the card shows 'Video coming soon')")
        t = r.get("thumbnail", "")
        if t and not t.startswith(("http://", "https://")) and not (root / t).exists():
            errors.append(f"{where}: thumbnail '{t}' not found")
        if t and not t.startswith(("http://", "https://")) and (root / t).exists() and (root / t).stat().st_size > 600 * 1024:
            warnings.append(f"{where}: thumbnail is over 600 KB; compress it for faster loading")
        if not t and r.get("published", True):
            warnings.append(f"{where}: no thumbnail (a generated cover is used)")
    return errors, warnings


def scan_personal(root=ROOT):
    errors = []
    for p in root.rglob("*"):
        if not p.is_file() or p.suffix.lower() not in SCAN_EXT:
            continue
        if any(part in SKIP_DIRS for part in p.relative_to(root).parts):
            continue
        if p.name == "validate.py":
            continue
        text = p.read_text(encoding="utf-8", errors="ignore")
        for m in EMAIL_RE.findall(text):
            if m not in ALLOWED_EMAILS:
                errors.append(f"{p.relative_to(root)}: contains an email address ({m}). Remove it before publishing")
        if p.suffix.lower() in {".js", ".css", ".svg", ".py", ".xml"}:
            continue  # code/icon path data looks like numbers; only text content is checked for phones
        for m in PHONE_RE.findall(text):
            digits = re.sub(r"\D", "", m)
            if 9 <= len(digits) <= 15 and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", m.strip()) and not re.fullmatch(r"[\d.]+", m.strip()):
                errors.append(f"{p.relative_to(root)}: looks like a phone number ({m.strip()})")
    return errors


def main():
    site, reels = load()
    errors, warnings = check_reels(site, reels)
    errors += scan_personal()
    pub = [r for r in reels if isinstance(r, dict) and r.get("published", True)]
    for w in warnings:
        print("  warning:", w)
    for e in errors:
        print("  ERROR:  ", e)
    print(f"\n{len(reels)} entries, {len(pub)} published, {len(errors)} errors, {len(warnings)} warnings")
    if not errors:
        print("OK: numbering is unique and no personal info was found.")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())

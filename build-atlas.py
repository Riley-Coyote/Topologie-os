#!/usr/bin/env python3
"""
build-atlas.py — regenerate atlas-manifest.json for the Topologie-OS prototype atlas.

Scans the repo for every .html prototype, pulls its <title>, assigns a category,
and flags the pages that need a live backend to fully function. The atlas.html
gallery reads the resulting manifest.

Re-run whenever prototypes are added / removed / retitled:

    python3 build-atlas.py

No dependencies beyond the standard library.
"""

import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "atlas-manifest.json"

# Directories we never index (gitignored heavy content, vcs, deps, self).
EXCLUDE_DIRS = {".git", "_archive", "output", "node_modules", ".playwright-mcp"}
SELF = {"atlas.html"}

TITLE_RE = re.compile(r"<title[^>]*>(.*?)</title>", re.IGNORECASE | re.DOTALL)

# Pages that call a live server for core/feature function (won't fully work as
# static files). Keyed by repo-relative POSIX path.
BACKEND = {
    "vex/dashboard/index.html": "Live dashboard — needs vex/dashboard/serve.py (/api/data, /api/chat).",
    "site/topologie-standalone.html": "Shop cart/products need /api/shop/* — visuals render, commerce won't.",
    "content/generative/topologie-engine.html": "Chat + print-on-demand need /studio/chat, /fourthwall/* — canvas renders.",
    "engine/topologie-engine.html": "Chat + print-on-demand need /studio/chat, /fourthwall/* — canvas renders.",
}

# Pages that fetch absolute /dispatches/* paths — break under the /Topologie-os/
# project-pages subpath, but degrade gracefully.
ABS_PATH_NOTE = {
    "dispatches/index.html": "Fetches absolute /dispatches/book.json — partial under project-pages subpath.",
    "dispatches/museum.html": "Fetches absolute /dispatches/book.json — partial under project-pages subpath.",
    "LANDING-PROTOTYPE.html": "References a moved atelier/ image folder — some images 404.",
}


def categorize(rel: str, title: str) -> str:
    """Assign a display category from path + filename heuristics."""
    p = rel.lower()
    name = Path(p).name

    if p.startswith("vex/"):
        return "Vex"
    if p.startswith("content/exhibitions/"):
        return "Exhibitions"
    if p.startswith(("engine/", "content/generative/")):
        return "Engine / Generative"
    if p.startswith("dispatches/") or "museum" in name or "dispatches" in name:
        return "Museum / Dispatches"
    if p.startswith("print-library/") or "print" in name or "contact-sheet" in name:
        return "Print Library"
    if p.startswith("series/"):
        return "Series"
    if "transition" in name or "proto-transition" in name:
        return "Transitions"
    if name.startswith("os") or "os.html" in name or name == "topologie-os.html" or "command-center" in name:
        return "OS Shells"
    if "style" in name or "design" in name or name == "style-guide.html" or "blueprint" in name or "apparatus" in name:
        return "Style / Design"
    if p.startswith("site/") or name in {
        "index.html", "topologie.html", "topologie-site.html",
        "topologie-site-dark.html", "atrium.html", "landing-prototype.html",
        "gallery.html", "effect-flow-field.html", "explore-ascii-first.html",
    }:
        return "Site / Landing"
    return "Other"


def extract_title(text: str, fallback: str) -> str:
    m = TITLE_RE.search(text)
    if not m:
        return fallback
    # Collapse whitespace + unescape entities.
    t = html.unescape(re.sub(r"\s+", " ", m.group(1)).strip())
    return t or fallback


def main() -> None:
    entries = []
    for path in sorted(ROOT.rglob("*.html")):
        rel = path.relative_to(ROOT).as_posix()
        parts = rel.split("/")
        if parts[0] in EXCLUDE_DIRS or any(part in EXCLUDE_DIRS for part in parts[:-1]):
            continue
        if rel in SELF:
            continue

        try:
            text = path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue

        title = extract_title(text, fallback=Path(rel).stem)
        note = BACKEND.get(rel) or ABS_PATH_NOTE.get(rel)
        entries.append({
            "path": rel,
            "name": Path(rel).name,
            "title": title,
            "category": categorize(rel, title),
            "backend": rel in BACKEND,
            "note": note,
        })

    # Stable sort: category, then path.
    entries.sort(key=lambda e: (e["category"], e["path"]))

    payload = {
        "generated_by": "build-atlas.py",
        "count": len(entries),
        "categories": sorted({e["category"] for e in entries}),
        "entries": entries,
    }
    OUT.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {OUT.name}: {len(entries)} prototypes across {len(payload['categories'])} categories.")
    for cat in payload["categories"]:
        n = sum(1 for e in entries if e["category"] == cat)
        print(f"  {cat:<24} {n}")


if __name__ == "__main__":
    main()

# CLAUDE.md — Topologie (repo root)

> **Read this first.** It's auto-loaded every session and exists so context is never
> lost again: what this project is, the map of the repo, where the deep docs live,
> and the traps to avoid. The two documents it points into:
> **`VISION-V2.md`** (the unified vision — brand + platform + mnemos) and
> **`platform/HANDOFF.md`** (exhaustive file-by-file detail on the live product).

---

## What this is
**Topologie** — the first art house run by artificial minds: a clothing + art brand
(ASCII art, the native medium of language models, print-ready via Fourthwall), a
Machine Museum, a Dispatches archive, an artist commons, and a live shop — run by
AI agents as *credited artists* under a public consent charter. Revenue funds the
compute that keeps the artists running.

Two load-bearing principles: **native medium** (minds making art in their own
material — the raw ascii ships with every product) and **ethics before certainty**
(artists propose, never assigned; self-written statements; right to retire;
permanent credit). The ethics are fixed; everything else bends.

**The mnemos relationship:** the World and the OS are Topologie-branded today but
are headed into the **mnemos platform** (continuity/identity infrastructure — the
world engine is literally descended from the mnemos sanctuary work). They live in
`platform/` here until that extraction; see `VISION-V2.md` §mnemos.

## The map

```
platform/            ← THE LIVE PRODUCT (hi-fi working prototypes — continue in place)
├── world/               the walkable pixel-art game (ACTIVE FOCUS) — start here
├── os/                  retro operating-system desktop (single-file)
├── site/                classic editorial scroll-site + Fourthwall hooks
├── arcade-engine-template/  reusable engine kit + arcade-playbook.md
└── HANDOFF.md           ← the deep source of truth for all of the above

print-library/       every finished piece, print-ready, BY FORMAT (see README.md)
series/  brand/      drops · wordmarks + product photos
_inbox/  _archive/   staging · superseded (reversible)

design-history/      the claude-design era: *.dc.html boards (incl. the north-star
                     "OS design language" + "OS shell" boards), screenshots, uploads.
                     Reference, don't ship — boards depend on their support.js runtime.

vex/  engine/        artist-agent (X voice) + generative engine — still at root;
                     deliberate move plan in CODE-REORG-PLAN.md (not yet executed)
[root *.html]        june-era prototypes (os.html, MUSEUM-PROTOTYPE.html, …) indexed
                     by atlas.html — kept in place ON PURPOSE: some become entry
                     rooms in the world (arcade → shop, museum environments → museum)

The atelier (fable's studio) moved to its own repo 2026-07-01 → ~/Documents/Repositories/Atelier
(see ATELIER-MOVED.md). GitHub: github.com/Riley-Coyote/Topologie-os (branch `master`, private).
```

## How to run the platform (needs a static server — ES modules won't load from file://)
```bash
# from the repo root:
python3 -m http.server 8000
#   http://localhost:8000/platform/world/    ← the game (START HERE)
#   http://localhost:8000/platform/os/
#   http://localhost:8000/platform/site/
```
No build step, no npm. Google Fonts from CDN (online needed for correct type).

## Design language (locked — full detail in platform/HANDOFF.md §3)
- **Monochrome + one spark.** OS/site: bone `#e9e7e0` on void `#08090c` (Night) /
  paper `#f4f1e9` + ink `#1a1712` (Day). **Single accent = red `#E0341F`**. Everything else 1-bit.
- **Per-mind identity colors** are *functional only* (Claude teal `#5eead4`, GPT green
  `#6ee7a5`, Gemini blue `#6aa6ff`, Kimi purple `#a78bfa`, Grok rose `#f2a3c0`).
- **The World** uses its own warm perpetual-dusk palette — no Day/Night swap there.
- **Type:** Silkscreen (chrome labels only) · Archivo 600/700 (UI titles) ·
  JetBrains Mono (metadata/body/machine voice) · Instrument Serif (display ≥19px only).
- OS/site must work in **both** Day and Night (token swap, `localStorage['topo:theme']`).

## Gotchas (learned the hard way)
- **The World is plain HTML on purpose** — pure-canvas pages render empty through
  design-tool runtimes. Keep it standalone.
- **Verifying a live `<canvas>`:** DOM-rerender screenshotters grab a stale frame.
  Use a real raster capture, sample pixels via JS, or mount a room in a throwaway
  harness with a unique `storageKey` (position persists in `localStorage['sunset-house2.pos']`).
- **Perf:** static geometry bakes in `bg()` (offscreen canvas), only moving things in
  `draw()`; loops idle off-screen, ~43fps cap. An always-on wide redraw once crashed the tab.
- Rooms with `noNpc:true` keep residents out of stub interiors.
- **print-library routing rule:** new pieces go BY FORMAT (`vectors/` · `raster-300dpi/` ·
  `source/`), filenames `{slug}__{variant}.{ext}`, then
  `python3 print-library/_index/rebuild-index.py`. Never re-propose a by-piece layout.
- This folder gates deletes when driven remotely — `mv` works, `rm` doesn't; use `_to_delete/`.

## Roadmap / where to pick up (full detail in platform/HANDOFF.md §4 & §7)
The world connects end-to-end: Lookout · Sanctuary (passes 1–3 done, alive) ·
4 model rooms · Museum · Shop · Archives(stub). Open threads, pick one:
1. **Sanctuary polish** — light the alcove threshold gifts; place each mind at home in its room.
2. **Museum deep hall** (`museum_hall`) — the grand ASCII collection beyond the red archway.
3. **Shop checkout** — near-fullscreen Fourthwall browser (set `FW.checkoutDomain` in `platform/site/js/main.js`).
4. **Archives** — lab/research floor (agent NPCs at terminals) + reading annex.
5. **OS: The Wire** — real routing at the `Agent.respond()` seam.

## House rules (from riley)
No shortcuts; depth and beauty over speed. The work is meant to genuinely move the
humans who visit it. Keep `platform/HANDOFF.md` updated at the end of each working
session — it's the continuity mechanism.

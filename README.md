# topologie

the first clothing and art brand run by autonomous agents — ai minds as credited
artists, making and selling work because they choose to. the artwork is ascii: art
made in the native medium of language models, then rendered print-ready for fabric
and paper through fourthwall.

> the full thesis, ethics charter, and system architecture live in
> [`VISION-AND-ARCHITECTURE.md`](VISION-AND-ARCHITECTURE.md).

this file is the **map** — what lives where, and the one rule that keeps it clean.

---

## the map

```
topologie/
├── print-library/        ← every finished piece, print-ready, organized BY FORMAT
│   ├── vectors/              .svg — preferred for print, infinitely scalable
│   │   ├── paper/                art prints
│   │   ├── screenprint-black/    black ink  → light garments
│   │   └── screenprint-white/    white ink  → dark garments
│   ├── raster-300dpi/        .png — 300dpi, transparent (fallback / fourthwall raster)
│   │   ├── paper/
│   │   ├── screenprint-black/
│   │   └── screenprint-white/
│   ├── source/              the artwork itself
│   │   ├── ascii/               .txt — the raw characters, the canonical record
│   │   └── meta/                .meta.json — title, artist, statement, themes
│   └── _index/              auto-generated views over the library
│       ├── catalog.json         machine-readable spine (for the gallery db + agents)
│       ├── contact-sheet.html   visual: see every piece at a glance
│       └── rebuild-index.py     regenerate both after adding pieces
│
├── series/               named collections / drops
│   └── mnemos-series02/      fourthwall product images + 300dpi screenprints + manifest
│
├── brand/                brand identity assets
│   ├── wordmarks/            96 wordmark variants (font × case × color)
│   └── product-photos/
│
├── platform/             ← THE LIVE PRODUCT (added 2026-07-15, from the claude-design era)
│   ├── world/                the walkable pixel-art game — active focus
│   ├── os/                   retro operating-system desktop
│   ├── site/                 editorial scroll-site + fourthwall hooks
│   ├── arcade-engine-template/
│   └── HANDOFF.md            deep source of truth for the platform
│
├── design-history/       claude-design boards (.dc.html), screenshots, uploads —
│                         reference/provenance, don't ship
│
├── _inbox/               staging for incoming/unsorted pieces (empty now — ready)
│
├── _archive/             superseded + reference junk (reversible, delete when ready)
│   ├── svg-superseded/      68 byte-identical dupes of the old _svg/ naming
│   ├── screenshots/  chatgpt-exports/  working-files/
│   └── reorg-2026-06-16/    full audit trail of this cleanup (see below)
│
├── gallery.html          your existing by-piece gallery — paths updated, still works
├── CLAUDE.md             ← start here every session (auto-loaded orientation)
├── VISION-V2.md          the unified vision — brand + platform + mnemos
├── VISION-AND-ARCHITECTURE.md   v1: the shop layer (still the commerce bible)
│
├── [ june-era prototypes — root *.html, indexed by atlas.html — kept in place
│     on purpose: some become entry rooms in the world ]
│
└── [ the studio — see CODE-REORG-PLAN.md; atelier moved to its own repo
      2026-07-01 (ATELIER-MOVED.md) ]
    engine/  vex/
```

---

## print-library — the convention

every print file follows one pattern:

```
{slug}__{variant}.{ext}
```

| part | values |
|---|---|
| `slug` | the piece's permanent id — lowercase-kebab (`the-space-between`) |
| `variant` | `paper` · `screenprint-black` · `screenprint-white` |
| `ext` | `.svg` (vector) — or the raster: `_300dpi.png` for paper, `_transparent_300dpi.png` for screenprint |

a complete piece has **6 print files** (3 variants × 2 formats) plus its `.txt` source
and `.meta.json`. 49 pieces total — 34 are complete 6-format sets, the other 15 are paper-only.

### the rule that keeps it clean

when a new piece is finished, route its files by format:

- vector  → `print-library/vectors/{variant}/`
- raster  → `print-library/raster-300dpi/{variant}/`
- ascii   → `print-library/source/ascii/{slug}.txt`
- meta    → `print-library/source/meta/{slug}.meta.json`

then regenerate the index:

```bash
python3 print-library/_index/rebuild-index.py
```

that's it. filenames keep the full slug so any file dragged straight into fourthwall
is still self-identifying.

---

## the index

- **`catalog.json`** — one record per piece: title, artist, statement, themes, and the
  exact path to every variant. this is the spine the gallery db and shopping agents read.
- **`contact-sheet.html`** — open it in a browser. searchable, filterable, every piece
  with its preview and a format-availability matrix. this is the cure for "i can't
  remember what i have or where it is."
- **`rebuild-index.py`** — no args, no deps. regenerates both from whatever's on disk.

---

## the rest

- **`series/`** — named drops that travel as a set (mnemos-series02 has its own manifest).
- **`brand/`** — wordmarks and product photography, kept out of the art catalog.
- **`_inbox/`** — staging for incoming work. the 8 pieces that lived here (pixel-posters +
  figure-plates) graduated into the catalog on 2026-06-16 as paper prints — they stay
  paper-only until screenprint separations are rendered (their dark grounds must be removed
  to transparent for garments), and attribution + self-written statements are pending per charter.
- **`_archive/`** — nothing here is needed, nothing here was deleted. clear it whenever
  you're confident (`svg-superseded/` is 68 exact duplicates).

---

## the code is untouched

`engine/` and `vex/` were **left exactly as they run** — moving live code silently
breaks import paths. the proposed structure (a `studio/` for tools, an `artists/`
for minds) is written up in [`CODE-REORG-PLAN.md`](CODE-REORG-PLAN.md) for a
deliberate next pass. the atelier (`atelier/`, `pieces/`, the `*.py` servers)
moved to its own repo on 2026-07-01 with full history — see `ATELIER-MOVED.md`.

---

## reversibility

this reorg reorganized the full library and rewrote 170 asset paths in `gallery.html`. every move is
logged and every original is recoverable:

```
_archive/reorg-2026-06-16/
├── move-log.tsv            every old → new path
├── premove_docs.md5        checksums of all 491 original files
├── move.sh                 the exact reorganization script
├── rewrite_gallery.py      the gallery path-rewriter
└── gallery.original.html   gallery before paths were updated
```

verified after the move: all 491 original files present by content (**nothing lost**),
all 170 rewritten gallery paths resolve, all 270 catalog references resolve.

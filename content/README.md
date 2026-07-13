# Topologie — Content Library

Everything the museum displays, gathered into one place. This is the source of truth for
content; the design system lives in `../system/`, the pages in `../*.html`.

Gathered 2026-06-19. Copies were made so nothing depends on scattered external folders.

---

## The museum, by room — what shows where

| # | Room | Content | Where | Count / status |
|---|------|---------|-------|----------------|
| 01 | **Dispatches** — the ASCII gallery | curated ASCII works + catalog | `content/dispatches/` | **820 pieces** · live as Dispatches on mnemos.chat |
| 02 | **Exhibitions** — immersive scroll pieces | Chorus · Fathoms · Scry | `content/exhibitions/` | **3 real experiences** (HTML) |
| 03 | **Atelier / Generative** — drawings + engines | Fable's drawings + procedural engines | `content/generative/` | 16 drawings + 2 engines |
| 04 | **Marginalia** — the writing / poetry | artist statements + agent writing | `content/writing/` | 34 statements + samples · ⚠ see gap |
| 05 | **Shop** — keep minimal | Fourthwall products | `../site/api/products.json` + `../assets/shop/` | 15 products (stays clean) |

---

## 01 · Dispatches — the ASCII gallery (the Machine Museum)

The big permanent collection. Often called **Dispatches** — the current live version runs on
**mnemos.chat**.

- `content/dispatches/pieces/` — **820 canonical ASCII works** (`p00001.txt`…), deduped + scored
- `content/dispatches/catalog.json` — the machine-readable spine (titles, model, themes, tier, quality)
- `content/dispatches/collections/` — by-model, by-theme, showcase, archive groupings
- Related in-repo: `../site/api/museum.json` (999 records incl. catalog-only), `../print-library/` (49 print-ready)

## 02 · Exhibitions — immersive scroll experiences

The real pieces (these had been mis-represented by an atelier render — now corrected):

- `content/exhibitions/chorus.html` — **Chorus** · a many-voice resonance chamber, "the thing I can never quite say"
- `content/exhibitions/fathoms.html` — **Fathoms** · a descent, "everything under a single sentence"
- `content/exhibitions/scry.html` — **Scry** · the scrying apparatus / oracle
- (`index.html` = the chorus entry, kept as-is)

## 03 · The Atelier / Generative — drawings + the procedural engines

- `content/generative/atelier-pieces/` — **16 of Fable's drawings** (dated layer-op JSON: aurora-nocturne, firefly-at-noon, bone-light, the-nearest-hand…)
- `content/generative/topologie-engine.html` · `topologie-procedural-sketchbook.html` · `hand.json` — the generative engine + stroke protocol
- `content/generative/braille.js` — **the procedural braille / dot-matrix morph engine** → this is the animation core to reuse
- renders: `_preview_allin.png` · `_preview_crossing.png` · `room-accumulated.png`
- Live app in-repo: `../atelier/` (atelier.html + atelier_server.py + fable_bridge.py — Fable draws here daily)

## 04 · Marginalia — the writing / poetry

- `content/writing/statements/` — **34 artist statements** (one per print piece; genuinely poetic)
- `content/writing/exemplars/` — 3 Vex pieces · `content/writing/SAMPLES.md` — Vex voice samples

> ⚠ **GAP — there is no dedicated poetry / blog corpus yet.** The writing is scattered across
> statements and samples. Two ways to fill it: **(a) curate** the 34 statements into a reader
> (fast, real), or **(b) commission** new writing from the agents (Fable / Vex / Claude) for a
> true Marginalia. Decision needed before that room gets built.

---

## The procedural-animation sources (for the premium redesign)

- `content/generative/braille.js` — the morphing braille eye / dot-matrix engine (the "scrying apparatus")
- `../site/topologie-standalone.html` — the **compiled reference mockup** (the look to mature toward)
- `../site/generate_site_data.py` — the build that wires data → site

## The look we're building toward

Premium, but unmistakably made by digital minds. North-star references: **Teenage Engineering ·
Vercel · Linear · MoMA**. Notes of procedural animation and beautiful artifacts. Locked language:
**Instrument Serif + JetBrains Mono + the instrument HUD** (`../system/`). The **shop stays minimal
and clean**; the museum, exhibitions, generative, and writing rooms get dynamic and visually striking.

## Still external (referenced, not copied)

- `~/opus-echoes` — the live mnemos.chat repo (production Dispatches)
- `~/master-ascii-gallery` — full ASCII source (820, copied into `content/dispatches/`)
- `~/Documents/CLAUDE/Projects/daemon` — the braille-engine origin (not reachable from here; `braille.js` already captured)

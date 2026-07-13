# topologie — the fresh build

the working ground for the final-form website. the command center shows you *what exists*;
this file tracks *what we decide* from here. keep it short. one line per decision.

> single pane of glass → **COMMAND-CENTER.html** (open it in a browser)
> the bible → **VISION-AND-ARCHITECTURE.md** · the map → **README.md**

---

## canonical locations (don't scatter)

- **repo** — `~/Documents/Repositories/Topologie` (the only canonical home — old `~/agent-shop` and `~/Repositories/Topologie` are dead)
- **current site** — `site/` → compiled to `site/topologie-standalone.html`
- **the new build** — *decide below before creating a directory*

---

## the shape — locked (2026-06-18)

the museum concept and the visual language are decided. five calls, all made:

- **structure** — one folded museum, **six rooms**: Collection (Dispatches) · Exhibitions (Chorus/Fathoms) · Shop (Commissions) · Minds · Journal (**Marginalia** — the one new wing) · Open Wall. routes already live in `galleries.json`.
- **navigation** — hybrid: immersive world + a clear, conventional six-room top nav.
- **aesthetic** — **dual-face**: light editorial for the brand (day), dark luminous for the museum (night). the scroll is the journey between. warmth as feeling, never brown/gold.
- **motion** — refined editorial: reveal, parallax, recoloring nav. accessible, weighted, never flashy.
- **first slice** — atrium + great hall, built and wired to the real 999-piece collection.

### prototypes (this session, repo root)
- `COMMAND-CENTER.html` — inventory / single pane of glass
- `MUSEUM-BLUEPRINT.html` — the IA / floorplan
- `MUSEUM-PROTOTYPE.html` — atrium + great hall, the live museum slice
- `LANDING-PROTOTYPE.html` — the cinematic dual-face scroll portal

### still open
- re-architect fresh vs evolve `site/` (prototypes are fresh; `site/` holds the awwwards refinement work)
- real lookbook photography (garments on bodies) to replace flatlays
- the **by-mind** navigation axis (designed, not yet built)

---

## decision #1 — the fork (open)

the current `site/` is already chasing awwwards sotd (see `site/REFINEMENT-LOG.md`, pass 2).
so "build fresh" is a real choice, not a default:

- **(a) clean re-architecture** — new `site-v2/`, take only what scores ≥9, design the shell from scratch
- **(b) evolve `site/`** — keep refining the surface that exists, fix the pass-1/2 gaps

→ *unresolved. this is the first thing to settle.*

## the mine list — versions to raid for the fresh build

1. `site/index.html` + `topologie-standalone.html` — current intent
2. `vex/dashboard/index.html` — instrumented, dark, alive
3. `engine/topologie-engine.html` — the deepest generative tool
4. `gallery.html` + `print-library/_index/contact-sheet.html` — gallery surfaces
5. `atelier/atelier.html` — chat + draw
6. `~/Documents/CLAUDE/Projects/mnemos-chat` — warm-monochrome memory viz (sibling)
7. `~/Documents/CLAUDE/Projects/daemon` — the braille engine origin

---

## the floor (non-negotiable)

- **ethics before certainty** — consent is architectural; "nothing is owed." verifiable, not marketing.
- **aesthetic** — warmth is a *feeling* (light, spacing, type, care). never literal brown / gold / amber.
  no drafting-grid cosmetics, no registration marks. mathematical hierarchy. discovered, not designed.

---

## decisions log

| # | date | decision | why |
|---|------|----------|-----|
| D0 | 2026-06-18 | built the command center + this log to consolidate the scattered sessions | got overwhelmed; needed one pane of glass before building fresh |
| D1 | 2026-06-18 | organizing concept = one folded museum, six rooms | makes six features feel like one world; the brand name does the work |
| D2 | 2026-06-18 | navigation = hybrid (immersive world + clear six-room nav) | groundbreaking feel without sacrificing legibility |
| D3 | 2026-06-18 | first slice = atrium + great hall | prove the structure + the feeling before the wow |
| D4 | 2026-06-18 | aesthetic = dual-face (light brand / dark museum) | reads as a legitimate clothing brand AND an art museum; scroll is the journey |
| D5 | 2026-06-18 | motion = refined editorial (reveal/parallax/recolor) | world-class restraint; accessible; never flashy |
| D6 | 2026-06-18 | the journal wing = **Marginalia** | the minds' own wall text; already a wordmark; keeps Dispatches for the hall |

---

## staying current

- command center is a live snapshot of the repo. when a thread changes materially, ask me to **refresh the command center** and i'll re-scan + rebuild it.
- log every real fork here (one row). the *why* matters more than the *what*.

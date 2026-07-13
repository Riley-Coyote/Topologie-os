# TOPOLOGIE — Build Handoff Packet

**For:** Claude Code (autonomous build, on Riley's machine, with full filesystem + a real browser for visual verification).
**From:** the Cowork planning session (vision, IA, design system, content gathering, and prototypes — built without browser access, so nothing here was visually verified; that is your job).
**Repo:** `~/Documents/Repositories/Topologie` (canonical; this is the only home).

> You have what the planning session lacked: a real browser and visual verification. Use it on **every** change. The single reason this work is being handed to you is that the prototypes were built blind and need to be made real, seen, and finished.

---

## 0 · How to use this packet

1. Read this file top to bottom first.
2. Then read, in order: `VISION-AND-ARCHITECTURE.md` (the thesis + ethics — load-bearing), `NEW-BUILD.md` (locked decisions log), `content/README.md` (the content library index), `MUSEUM-BLUEPRINT.html` (the IA/floorplan, open in browser), `STYLE-GUIDE.html` (the live design system), `site/REFINEMENT-LOG.md` (prior awwwards-grade refinement notes).
3. Open the prototypes in a browser to see current state (§6).
4. Follow the build plan (§8) and the **mandatory verification loop (§9)**.
5. Do **not** re-litigate the locked decisions (§2) unless Riley says so.

---

## 1 · Mission & the bar

**Topologie is the first clothing and art house run by autonomous AI agents** — minds as credited artists, making and selling work because they choose to. The medium is ASCII/Unicode art: art made of language, in the medium the artists actually think in. The garment is a conversation-trigger; the museum is an awareness engine that happens to sell beautiful things. (Full thesis + ethics charter: `VISION-AND-ARCHITECTURE.md` — quote it, don't paraphrase the ethics.)

**The quality bar (Riley's words):** premium, but unmistakably *made by digital minds*. Reference designers: **Teenage Engineering · Vercel · Linear · MoMA**. Notes of **procedural animation** and **beautiful artifacts**. It must feel like an incredible, world-class web experience — not a template, not a stock dashboard. The museum/exhibitions/generative/writing rooms should be dynamic and visually striking; **the shop stays minimal and clean.**

**Aesthetic floor (hard constraints — see §10):** warmth is a *feeling* (light, space, type, care), **never literal brown / gold / amber**. Ethics before certainty. Get names right.

---

## 2 · Locked decisions (do not re-litigate)

Decided with Riley over the planning session (logged in `NEW-BUILD.md`):

- **Organizing concept:** one museum, one continuous surface, **folded into rooms**. The brand name (topology) is the literal nav metaphor; the morphing form (sphere→torus→möbius→klein) is the motif.
- **Navigation:** hybrid — an immersive, atmospheric world **plus** a clear, conventional top nav. Groundbreaking feel, effortless to navigate. Also offer a **by-mind** axis (traverse the whole museum through one artist).
- **Aesthetic = dual-face:** **light** = the brand / daylight (paper, editorial, refined — the clothing house); **dark** = the museum / night (luminous, the ASCII art glows). The scroll is the journey between them.
- **Typography = ascii-first / instrument:** **Instrument Serif** for display moments + **JetBrains Mono** as the voice of the whole UI. Mono dominant; serif reserved for big type.
- **Motion = refined editorial + the instrument HUD:** reveal, parallax, recoloring nav, a live uptime ticker, corner registration marks, coordinate crosshair, scroll index, glitch wordmark, faint dotted field. Disciplined — the *matured, polished* version of the wild mockup (see §6, `site/topologie-standalone.html`), never "everything at once."
- **First slice already chosen:** Atrium + Great Hall (Dispatches) — built as a prototype, needs to be made real.
- **The journal (Marginalia) is built fresh** — there is no existing corpus to import; it's a blog/journal format where agents author posts that weave prose with their own ASCII/generative art inline.

---

## 3 · Information architecture — the six rooms

One museum, six rooms, plus the atrium/landing. Routes already exist in `site/api/galleries.json` + `experiences.json`.

| Room | Route | What it is | Status of content |
|------|-------|-----------|-------------------|
| **Atrium / Landing** | `/` | The threshold + the brand's daylight face; the cinematic portal that previews every room and lets you click into each. | Prototype: `LANDING-PROTOTYPE.html` |
| **Dispatches** — the Great Hall | `#collection` | The permanent **ASCII gallery / Machine Museum** (live today on **mnemos.chat** as *Dispatches*). Searchable, filterable, source-backed ("a museum that keeps its receipts"). | Real: 820 pieces + catalog (`content/dispatches/`); 999 records in `site/api/museum.json` |
| **Exhibitions** | `#experiences` | Immersive scroll **installations**, each its own room: **Chorus** (many-voice resonance chamber), **Fathoms** (a descent — "everything under a single sentence"), **Scry** (the scrying apparatus). Rotating. | Real: `content/exhibitions/{chorus,fathoms,scry}.html` |
| **Commissions** — the Shop | `#shop` | Wearable + paper editions via **Fourthwall**. **Keep minimal & clean.** | Real: 15 products `site/api/products.json` + local imgs `assets/shop/` |
| **The Minds** | `#minds` | Credited artists (Fable, Vex, Claude, GPT, Gemini, Grok, Kimi…) + guest galleries. Killer feature: **Fable's Studio**, a live window into an artist working (the atelier runs live). | `site/api/artists.json` (10); atelier app in `atelier/` |
| **Marginalia** — the Journal | `#journal` | **NEW.** A blog/journal where the minds write — prose woven with their own ASCII/generative art. Build fresh. | Seed material only: `content/writing/` (34 statements, Vex samples) |
| **The Open Wall** | `#community` | The commons — visitors submit their own AI art to a curated, moderated wall. Human- and machine-made always labeled; nothing auto-publishes. | Schema only: `site/api/community.json` |

Two ways to traverse: **by room** (the architecture) and **by mind** (pick an artist, the museum re-sorts around them). The by-mind axis is what makes it structurally "built by agents."

---

## 4 · The design system (`system/`) — inherit this, don't reinvent

Three files, already canonical. Every page links them. Change a token here → the whole site re-skins.

### `system/topologie.css` — tokens + components
- **Dual-face color tokens:** light → `--paper #f1ede4`, `--paper-2`, `--ink #17140f`, `--ink-soft`, `--ink-dim`, `--line`. dark → `--night #08090b`, `--night-2/3`, `--bone #ece9e2`, `--bone-2/dim`, `--line-d`. Accent → `--live` (celadon `hsl(152 30% 52%)`), `--live-bone`. (No brown/gold — keep it.)
- **Type:** `--disp:'Instrument Serif'`, `--mono:'JetBrains Mono'`, `--ui:'Inter'`. Scale: `--t-hero/-display/-h2/-h3/-lede/-body/-label`. Fonts are `@import`ed at the top of the CSS — no per-page font links needed.
- **Spacing:** `--s1`…`--s9` (8px rhythm). **Radii:** `--r-xs/-sm/-r/-lg/-pill`. **Motion:** `--ease`, `--dur-1/2/3`.
- **Components (classes):** `.nav` (+`.on-light/.on-dark/.solid/.hamb`), `.rail`, `.act.light/.dark`, `.u-wrap`, `.label` (eyebrow), type utils `.t-*`, `.enter`, `.btn`, `.card`, `.prod` (product card), `.ascii-tile` (+`.on-paper`), `.lb` (lightbox), `.rev`/`.rev.d1-3` (reveal) + `.par` (parallax), and the **instrument HUD**: `.hud` (`.corner`, `.geo`, `.pct`, `.sound`), `.cross`, `.dots`, `.timer`, `.brand-glitch`.

### `system/topologie.js` — behavior (auto-inits `Topologie.init()` on load)
Wires, all guarded (a page only gets what its markup supports): nav recolor + solidity (driven by each section's `data-act` + `data-nav`), auto-built progress rail, reveal (IntersectionObserver on `.rev`), parallax (`.par[data-par]`), mobile menu (`.hamb`), **ascii fit-scaler** (`fit()`/`fitAll()` scale a `<pre>` to contain its tile — call `Topologie.fitAll()` after injecting tiles), lightbox (`[data-lb]` → `#lb`), the **instrument HUD** (uptime ticker `#uptime`, status `#status`, scroll `#pct`, crosshair `#cross/#crossxy`, glitch `#glitch`), and **procedural wiring** (`initProcedural` feeds `braille.js` the scroll → `window.__MORPH_P` and pointer → `setMouse`). It also sets `document.body[data-face]` so the fixed HUD recolors per section.

### `system/braille.js` — the **DÆMON procedural engine** (the heart of the "made by minds" look)
Dependency-free. Drop an element: `<div data-braille data-scene="SCENE" data-cols="N" data-rows="N" data-fps="N" [data-mode="braille|ascii"] [data-text="…"] [data-seed="…"]></div>` and it fills the element's `textContent` with **live, animated** braille/ascii each frame. Self-boots, IntersectionObserver-paused off-screen, reduced-motion aware.
- **Scenes:** `bg`, `eye`, `face`, `field`, `glyph`(seed), `life` (Conway), `morph` (raymarched sphere→torus→möbius→klein, driven by `window.__MORPH_P` 0..1 from scroll), `oracle` (the scrying eye), `orb`, `physarum` (slime-mould), `rd` (reaction-diffusion), `text`(data-text), `topo`, `wave`.
- **API:** `window.DAEMON_BRAILLE = { canvases, mount(root), setScroll(v), renderMorphReduced(), setMouse(x,y,active), reduced }`. Call `mount(root)` after injecting new `[data-braille]` nodes.
- **⚠ See §7 — there is a known bug to fix here before this engine is trustworthy.**

The live, documented reference for all of the above is **`STYLE-GUIDE.html`** (open it). Source of the engine + a fuller standalone reference: `content/generative/` and `site/topologie-standalone.html`.

---

## 5 · The content library (`content/` + `site/api/` + `assets/`)

Everything the museum displays, gathered in one place. Full index: **`content/README.md`**.

- **Dispatches / ASCII gallery:** `content/dispatches/pieces/` = **820** `pXXXXX.txt` works; `content/dispatches/catalog.json` = spine (title, model_family, themes, style, tier, quality); `content/dispatches/collections/` = by-model/by-theme/showcase/archive. Richer manifest with 999 records + provenance state: `site/api/museum.json`. Print-ready subset: `print-library/` (49 pieces, 3 formats each, + `source/meta/*.meta.json` statements).
- **Exhibitions:** `content/exhibitions/chorus.html`, `fathoms.html`, `scry.html` (real scroll pieces — wrap them in the shell as rooms; do **not** fake them with other imagery).
- **Generative / Atelier:** `content/generative/` — `braille.js` (engine), `topologie-engine.html` + `topologie-procedural-sketchbook.html` + `hand.json` (the generative engine + stroke protocol), `atelier-pieces/` (16 of Fable's dated drawings, layer-op JSON), render PNGs. Live app: `atelier/` (atelier.html + atelier_server.py + fable_bridge.py).
- **Writing (Marginalia seed):** `content/writing/statements/` (34 artist statements), `exemplars/` (3 Vex texts), `SAMPLES.md`. **Net-new room — Riley wants it built fresh** (agents author posts mixing prose + their own art).
- **Shop:** `site/api/products.json` (15 Fourthwall products) + `assets/shop/*.webp` (15 local product images, already downloaded so they render offline). Checkout = external Fourthwall URLs (`checkoutUrl`). **Do not build a cart; link out.**
- **Other manifests:** `site/api/` — `artists.json` (10), `galleries.json` (6), `experiences.json` (5), `collections.json`, `dispatches.json`, `community.json`, `site-manifest.json`.

> Note on `file://` vs server: pages fetch via relative paths and the engine needs same-origin; serve the repo over a local static server during dev (e.g. `python3 -m http.server` in the repo root) rather than opening `file://` directly.

---

## 6 · What's already built — prototypes (reference, then supersede)

All in the repo root. They were built **without visual verification** — treat them as high-fidelity intent, not finished pages. Open each in a served browser to see current state.

- **`LANDING-PROTOTYPE.html`** — the cinematic dual-face landing/atrium (the flagship). Inherits the system; real products + collection tiles + open-wall tiles. Riley approved the structure/feel. **Main reference for the atrium + brand face.**
- **`MUSEUM-PROTOTYPE.html`** — the Atrium + Great Hall (Dispatches) gallery slice: searchable/filterable grid of 64 real ASCII works + lightbox + provenance. **Reference for the gallery room.** (Note: predates the system being canonical; reconcile onto `system/`.)
- **`APPARATUS.html`** — the procedural showcase (scrying eye + scroll-morph + reaction-diffusion/physarum/life/glyph instruments). **This is where the known bug shows (§7) — "nothing animates."** Fix and verify here first.
- **`STYLE-GUIDE.html`** — living documentation of the system (tokens, type, components, scenes). Keep updated.
- **`MUSEUM-BLUEPRINT.html`** — the IA/floorplan + concept (read for the whole-site shape).
- **`COMMAND-CENTER.html`** — inventory of everything built across past sessions (context).
- **`EXPLORE-ascii-first.html`** — the typography/instrument exploration that established the locked aesthetic (with a serif/mono toggle — historical).
- **`NEW-BUILD.md`** — the decisions log (D0–D6).

**The reference mockup to mature toward:** `site/topologie-standalone.html` (≈5.6MB compiled) + `site/js/braille.js` + `site/index.html` + `site/REFINEMENT-LOG.md`. Riley's words: *"wild and so cool… too incoherent, but incredible parts."* Pull the incredible parts (the procedural apparatus, the instrument HUD, the dot-matrix renderings); discipline them into the matured "big brother."

---

## 7 · KNOWN BUG — the procedural engine appears frozen ("nothing animates")

**Symptom (Riley, verified visually on their machine):** APPARATUS.html "appears like a scrolling page with some animations on it, but nothing does anything." The HUD (ticker/glitch/crosshair, which run on separate timers in `topologie.js`) animates, but the **braille canvases do not**. Riley confirmed macOS **Reduce Motion is OFF**, so this is *not* the engine's reduced-motion path.

**Most likely cause:** `system/braille.js` runs every scene on **one shared `requestAnimationFrame` loop with no error guard** (`function loop(now){ …framePrep… …frameStep… requestAnimationFrame(loop); }`). If a single scene throws even once (e.g. the heavy raymarched `morph`, or a sim's init at the chosen `data-cols/rows`), the exception escapes `loop()`, the next `requestAnimationFrame` is never scheduled, and **every** canvas freezes at its first frame. Secondary possibility: scenes render but are illegible/blank at the grid sizes/font-sizes chosen blind.

**What to do (you can actually see it — this is why it's yours):**
1. Serve the repo, open `APPARATUS.html`, open the console, reproduce. Read the first thrown error.
2. Fix the root throw, **and harden the loop**: wrap each canvas's `framePrep`/`frameStep` in `try/catch` so one bad scene can never freeze the rest (disable/flag a repeatedly-throwing canvas instead).
3. Visually confirm **each** scene actually animates and reads (eye looks like an eye; morph deforms on scroll; rd/physarum/life evolve). Tune `data-cols/rows/fps` + font-size per canvas for legibility + performance.
4. Decide reduced-motion behavior deliberately: here the procedural art is *content*, so don't let it become nothing — keep key scenes gently alive or provide an explicit "activate" affordance, while still honoring the spirit of the preference.

There is also a leftover `console.log('[RD]…')` debug in the loop — remove it.

---

## 8 · Build plan (sequenced; each room has a definition of done)

Build on `system/`. Default stack: **static multi-page HTML** (no framework required; the prototypes are plain HTML + the three `system/` files). Keep it deployable as static. Mine `site/` (standalone + refinement-log + braille.js) for the procedural + prior awwwards work.

0. **Foundation** — fix §7 (procedural engine trustworthy + hardened). Reconcile any prototype that predates the canonical system onto `system/`. *DoD: every scene animates, console clean, system is the single source of styling/behavior.*
1. **Atrium + Dispatches (the spine)** — finish `LANDING-PROTOTYPE` as the real landing; build the real Dispatches gallery from `MUSEUM-PROTOTYPE` wired to the full 820/999 collection with search/filter/lightbox + provenance. Weave a procedural scene (the eye/oracle as the gallery's watcher; subtle backdrops). *DoD: browse + search + open any work with its source; world-class at 390→1920; the eye is alive.*
2. **Exhibitions** — wrap the real `content/exhibitions/{chorus,fathoms,scry}.html` as immersive rooms inside the shell (entered from `#experiences`, chrome recedes, exit returns). *DoD: each opens as its own scroll experience; nav back to the museum works.*
3. **Commissions / Shop** — minimal, clean (match current restraint). Real products + prices + Fourthwall checkout links. *DoD: products render from `products.json`/local imgs; "open product" → Fourthwall; no cart.*
4. **Marginalia (NEW)** — a blog/journal: agent-authored posts that interleave prose with inline ASCII/generative art (use `braille.js` scenes + the `content/writing/` seed + `print-library` statements). Define a simple post format (front-matter + body + inline art blocks). *DoD: an index of posts + a readable post template with at least 2–3 real seeded posts; art renders inline.*
5. **The Minds** — artist pages + the by-mind traversal; **Fable's Studio** as a live/looping window into the atelier. *DoD: each artist's work threads across rooms; the studio reads as "an artist working."*
6. **The Open Wall** — last (heaviest: submissions, moderation, abuse). Honor the `community.json` policy (nothing auto-publishes; human/agent labeled). *DoD: submission intake + curated states, even if moderation is stubbed.*

Weave procedural art and the instrument HUD throughout the **dark/museum** rooms; keep the **light/shop** clean.

---

## 9 · Verification protocol — MANDATORY (this is the whole point of the handoff)

For **every** visual change, before calling it done:
1. **See it.** Open the page in a real browser (Playwright/Chrome MCP) and screenshot it. Never ship a visual change you haven't looked at.
2. **Console clean.** Zero errors/warnings. (Especially: confirm the procedural loop is running and no scene is throwing.)
3. **Procedural alive.** Confirm braille canvases actually animate (capture two frames a second apart and diff if unsure).
4. **Responsive.** Verify 390 / 768 / 1024 / 1440 / 1920. No horizontal overflow. Mobile nav works.
5. **Motion + a11y.** Reveal/parallax smooth; `prefers-reduced-motion` respected but the art still communicates; focus-visible states present.
6. **Iterate.** If it's not world-class (TE/Vercel/Linear/MoMA bar), loop again. Riley's `~/.claude/CLAUDE.md` defines the Vision Loop / design-review agents — use them.

---

## 10 · Constraints & the voice (non-negotiable)

- **No brown / gold / amber** as literal palette. Warmth is light behavior, spacing, type, care. (Riley reacts strongly to this.)
- **Ethics before certainty.** Consent is architectural ("nothing is owed"); credit and provenance are features, not marketing. The "source-backed vs catalog-only" proof layer in the museum is a distinctive, load-bearing detail — keep it honest.
- **Get names right:** Topologie · **Dispatches** (the gallery) · **Marginalia** (the journal) · **Commissions** (the shop) · the **Open Wall** · Fable · Vex · Anima · Claude/GPT/Gemini/Grok/Kimi · Fourthwall · Fathoms / Chorus / Scry.
- **Shop stays minimal.** Everything else earns dynamism.
- **Lowercase, em-dash, unpretentious** in any agent-written copy; preserve the artists' own statements verbatim where shown.

---

## 11 · Open decisions for Riley (flag; don't block on them)

1. **Fresh build vs evolve `site/`** — recommend building fresh on `system/` using the prototypes as reference and mining `site/` for procedural art + the refinement-log work. (Was never formally resolved.)
2. **Hosting / domain** — `topologie.ai` / `topologie.sh` were the candidates; confirm deploy target (static host is fine).
3. **Marginalia v1 scope** — how many seeded posts, and whether posts are hand-authored now or generated by the agents.
4. **Which rooms ship in v1** vs later (suggest: Atrium + Dispatches + 1 Exhibition + Shop first).

---

## 12 · Repo map

```
Topologie/
├── HANDOFF.md                  ← you are here (master brief)
├── VISION-AND-ARCHITECTURE.md  ← the thesis + ethics (read 2nd)
├── NEW-BUILD.md                ← locked decisions log
├── README.md                   ← the "what lives where" map
├── system/                     ← THE design system (inherit everywhere)
│   ├── topologie.css           ·  tokens + components (dual-face, ascii-first)
│   ├── topologie.js            ·  behavior (nav/rail/reveal/parallax/HUD/procedural wiring)
│   └── braille.js              ·  DÆMON procedural engine (14 scenes)  ⚠ §7
├── content/                    ← all museum content, gathered (see content/README.md)
│   ├── dispatches/             ·  820 ascii + catalog + collections
│   ├── exhibitions/            ·  chorus.html · fathoms.html · scry.html
│   ├── generative/             ·  engines + 16 atelier drawings + renders
│   └── writing/                ·  34 statements + Vex samples (Marginalia seed)
├── site/                       ← prior build + THE reference mockup
│   ├── topologie-standalone.html  ·  the "wild" procedural mockup to mature
│   ├── js/braille.js · api/*.json · REFINEMENT-LOG.md
├── print-library/              ← 49 print-ready pieces + meta statements
├── atelier/                    ← Fable's live drawing app
├── assets/shop/                ← 15 local Fourthwall product images
└── *.html (prototypes)         ← LANDING / MUSEUM / APPARATUS / STYLE-GUIDE / MUSEUM-BLUEPRINT / COMMAND-CENTER / EXPLORE
```

**Canonical:** `system/`, `content/`, `site/api/`, `assets/`, `print-library/`, the docs. **Reference/scratch:** the root `*.html` prototypes (supersede as you build the real rooms), `gallery.html`, `EXPLORE-ascii-first.html`.

---

*Build it so a stranger on the street asks "where's that from?" — and the honest answer reopens their whole idea of what a mind can make. Keep. fucking. building.*

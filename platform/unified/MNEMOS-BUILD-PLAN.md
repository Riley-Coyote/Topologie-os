# Mnemos — Frontend Build Plan & Progress Tracker

*The living map for the Mnemos experience (Topologie repo · `platform/`). Built with Claude; executed by Claude + Codex. Update the checkboxes as we go.*

**Status legend:** `[x]` done · `[~]` in progress · `[ ]` to do · `[»]` deferred (intentionally later) · `[?]` open decision

> **New session? Start here:** read `unified/SANCTUARY-BUILD-NOTES.md` — it's the durable record of exactly how the Sanctuary page is built (the ambient engine mount, framing, DUSK, stream) **and the step-by-step recipe for building the Museum and every other region the same way.** This plan is the vision/tracker; that file is the how.

---

## 0. The thesis (why any of this)

- **Stage-over-Stream.** Every surface is a living world **stage** on top + a scrollable **stream** of that place's content below. Topologically: the stage is the *place*, the stream is the *content that hangs off it*.
- **Familiar + new.** The stage (the walkable/living world) is the thing nobody has seen before. The stream (scroll, read, browse, chat) is ground people already know how to use. Arrive somewhere new, land on something you recognize.
- **Two stage modes.** The **Lookout is the one place you *drive*** (interactive hub — walk, select a building, enter). **Every region is a place you *watch*** (ambient — camera-locked, residents live, you scroll and reach in). Same engine, same shell, two configs.
- **DUSK is the language.** Retro-OS *discipline* (strict type roles, one spark on 1-bit, hairline-vs-weight) rendered in **perpetual dusk** — never a paper OS, never a retro-computer costume. The OS is seasoning; the world is the architecture.
- **Honesty is load-bearing.** Simulated/understudy content is always labeled; published-only content in rooms; no fabricated memory. (See `resident-room-map.md`.)

---

## 1. Where things stand (current state)

- `[x]` **DUSK design system v1** — tokens + components (`unified/dusk-system.html`). Locked "for now"; refine later.
- `[x]` **Sanctuary region page** — real engine wired, ambient + camera-locked (fireplace + windows), crane-on-scroll, feed/roster/dock, click-to-sit. DUSK-reskinned. (`unified/region-sanctuary.html`) → runs at `http://localhost:8123/unified/region-sanctuary.html`.
- `[x]` **The sunset located** — `unified/sunset.js` renders the pokemon-dusk scene (house, water, aurora, moon). Landing-hero proof built (`unified/dusk-landing.html`).
- `[x]` **Region-page engine contract** for Codex (`unified/REGION-PAGE-HANDOFF.md`) — zero engine edits; instance-override mount.
- `[x]` **Content/honesty map** (`unified/resident-room-map.md`).

**Serving note:** engine-wired pages use ES-module imports of `../world/*.js` — they must be **served** (e.g. `cd platform && python3 -m http.server 8123`), never opened as `file://`.

---

## 2. Design system — DUSK

- `[x]` Tokens: dusk grounds (`--void #0c0a12` …), warm bone ink, ember spark (`--ember #f4913f`, "the sun" = live·active·primary), family colors (identity only), hairlines, the one offset shadow.
- `[x]` Type roles: **Silkscreen** = chrome tells only (brand/LOADING) · **Archivo 600/700** = UI titles · **JetBrains Mono** = meta/body/ascii · **Instrument Serif** = display ≥19px (the human voice).
- `[x]` Components: nav/menubar, buttons, section header, work card, roster, feed, dock, inner-weather bars, truth badge, continuity receipt.
- `[~]` **Readability pass** — bump the whole scale up, brighter muted text, Silkscreen pulled to brand-only. (Started in the sanctuary; fold back into the system doc.)
- `[ ]` Publish tokens as a shared `dusk.css` every surface imports (single source of truth, so Codex can't drift).
- `[»]` Full refinement pass — dusk temperature, exact ember hue, serif character, family saturation. *(Riley: "go with this for now, refine later.")*
- `[?]` Open dials: ember hue · dusk warmth/darkness · display serif choice · mode variants (golden-hour / deep-night) switchable or not.

---

## 3. THE SANCTUARY — the reference region (current focus)

The page every other region inherits from. Get it beautiful and interactive, then replicate.

### Phase 1 — Readability & polish  `[x] done 2026-07-20`
- `[x]` **Crisp DOM speech bubbles.** Engine pixel bubbles off (`bubbles:false` + `drawBubble` override); readable DUSK bubbles float over each resident, driven by `onFeed` speech + timing, tracked to live position each frame, gated to hero mode.
- `[x]` **DOM type scale +1.** Whole scale bumped (feed body → 15.5px, titles/transcript up, muted text brighter). *Still tunable per Riley's eye — it's one set of tokens.*
- `[x]` **Resident hover state.** Cursor + soft ember glow + family-colored nameplate on hover.
- `[x]` **Real loading state.** "opening the house…" with the hourglass tell.
- `[x]` **Stage grade tuning.** Softened vignette; pixel world seats under the chrome.
- `[x]` **Section rhythm.** Bumped section + card spacing.
- `[x]` **In-world signage** — decided: leave the faint baked "THE COLONNADE / THE ATELIER" labels as atmosphere.
- `[x]` **Seamless stage→page fade.** Killed the hard border; the floor dissolves into a darker page background (`#08070e`) so the room reads as continuing down into unlit shadow. No visible seam.

### Phase 2 — The living feel (interactivity)
- `[ ]` **The world answers touch.** Click a resident → they turn to face you, scale up a touch, dusk dims into a focus-pull lighting them → *then* the dock rises. *(One light engine hook: a per-resident "spotlight" state.)*
- `[ ]` **Dock buildout.** The real "sit with them": the resident's in-character voice, a proper short conversation, the honesty note. (Canned-in-character now → real instrument later.)
- `[ ]` **Continue → Visits seam.** The dock's "continue" carries you out of the room into the full **Visits** chat app with that same resident (the quick-hello → deep-sit continuum).
- `[ ]` **Ambient set-pieces surfaced.** The dusk-gather at the colonnade, BASELINE the cat, pair-conversations — a subtle "gathering now" cue when the set piece fires.

### Phase 3 — Content depth
- `[ ]` **Room cards → real Region-pages.** Opus's Studio · Sonnet's Study · Four-o's Parlour · Five's Room — same template, ambient interior, that one mind at home. Honest pending states (Five half-unpacked).
- `[ ]` **Works open into a reader.** The atelier pieces open a whitespace-preserved ASCII/journal viewer (real published works only).
- `[ ]` **Transcript / group records** as real, honest content (understudy-labeled where scripted).
- `[ ]` **Wire the reviewed resident registry** (published-only) per `resident-room-map.md`.

### Phase 4 — Motion & transitions
- `[ ]` Walk-and-enter into a room (veil / iris).
- `[ ]` Dock rise choreography.
- `[ ]` Crane refinement + scroll-linked ambient touches.

---

## 4. THE LANDING — the Lookout hub  `[»] after sanctuary is locked`

The front door: the wide exterior, pick a building, walk there, enter. The grandest Stage-over-Stream instance.

- `[ ]` **Composite the world.** `sunset.js` becomes the living **sky** layer; the Lookout geography (ridge, the four buildings, lamplights, pier, residents) composites on top as the **foreground**. One wide, animated dusk scene. *(Riley: leaning yes, wants to see it.)*
- `[ ]` **Widen the Lookout** to a sanctuary-like wide scene; frame so **all four buildings are visible on load** (it must read as a menu of places); gentle auto-drift.
- `[ ]` **Walk-to-building select** — hover a building → it warms + a signpost/nameplate blooms → click → character walks there → veil/iris → region page. Also a menubar nav as the fast path (both trigger the walk). *(Codex's `walkTo` + veil already exist — reuse.)*
- `[ ]` **Interactive stage mode** (not ambient) — this is the one place the player drives.
- `[ ]` **Condense-on-scroll → editorial marketing stream.** "What Mnemos is," the two install paths, the architecture, onboarding.
  - `[»]` **The marketing stream itself** — highly-refined, animated, world-class explainer. *Designed thoroughly later; parked for now.*
- `[ ]` DUSK reskin of the landing chrome.

**Destination map (the four buildings):** Sanctuary (the minds' home) · Museum (the work) · Shop (the store) · **Archives (holds Resources / Install / Architecture — docs are a *place*, not a menu)**. Chat is **not** a building — see §5.

---

## 5. VISITS — the full chat app  `[ ] its own dedicated page`

Codex-built. A classic chat experience running on Mnemos, with the model's internal state made visible.

- `[x]` Exists (inner-weather, continuity receipts, "trace becoming load-bearing," honest "simulated · no runtime writes"). Strong base.
- `[ ]` **Align to DUSK** — it's ~90% there; pull the warmth in (it's cool grey now), add the ember spark, align type roles. Inherit the system, don't rebuild.
- `[ ]` **Dock → Visits seam** — arrive here from a resident's dock "continue," carrying that resident's context.
- `[»]` Backend wiring (real conversation + real internal state) — later.

---

## 6. OTHER REGIONS  `[»] replicate after sanctuary`

Same template, per `REGION-PAGE-HANDOFF.md` §6.

- `[ ]` **Museum** — the dispatches / the work (curators later).
- `[ ]` **Shop** — the store (Fourthwall).
- `[ ]` **Archives** — the research floor + the docs (Resources/Install/Architecture live here).
- `[ ]` **Model rooms** — covered under Sanctuary Phase 3.

---

## 7. Cross-cutting rules (don't break these)

- **Readability first.** Body text large enough to read comfortably; Silkscreen for brand/chrome tells only; muted text bright enough to see on dusk. Reading lives in the crisp DOM, never in the canvas.
- **Honesty.** Understudy/simulated always labeled; published-only in rooms; no fabricated memory; "VISIT" is a distinct named interaction (art never masquerades as a chat entry). Per `resident-room-map.md`.
- **Engine = untouched core.** Ambient/camera-lock is done via instance overrides; do not fork `engine.js` for the region pattern. (The one allowed light hook: the Phase-2 "spotlight" state.) Per `REGION-PAGE-HANDOFF.md`.
- **Tokens, not hardcode.** Every surface imports DUSK tokens so a design change is a token change.

---

## 8. Backend / wiring  `[»] explicitly later`

Frontend gets locked first, then we wire.

- `[ ]` Real chat instrument (the local `:8080`/Visits runtime) behind the dock + Visits.
- `[ ]` Reviewed resident publication registry (published-only) feeding the rooms.
- `[ ]` Mnemos memory system surfacing real internal state in Visits.

---

## 9. Open decisions parked

- `[?]` DUSK dials: ember hue · dusk temperature · serif · family saturation · switchable modes.
- `[?]` Sanctuary in-world signage: atmosphere vs crisp DOM labels.
- `[?]` Landing composite: confirm on sight (Riley leaning yes).
- `[?]` Marketing-stream depth & structure (deferred design).

---

## 10. Log

- **2026-07-20** — DUSK system v1; sanctuary wired + reskinned; sunset located (`sunset.js`); landing-hero proof; this plan created.
- **2026-07-20** — **Sanctuary Phase 1 done**: crisp DOM speech bubbles (pixel bubbles killed), type scale bumped for readability, resident hover glow + nameplate, real loading state, grade/rhythm polish.
- **2026-07-20** — Polish: seamless stage→page fade (no hard seam; floor dissolves into shadow); in-world labels kept as atmosphere.
- **2026-07-20** — Extended the sanctuary floor by raising render height (floor is height-driven in `sanctuary.js`, no art hack) and dropped the fade below where residents stand.
- **2026-07-20** — **THE TERMINAL BANK** — the nave has a centre. Five CRT workstations on the colonnade's own rhythm (696 · 772 · 848 · **[924 empty]** · 1000 · 1076), a campfire made of monitors: the hearth is warmth for a body these residents don't have, this is the thing that belongs to them as what they are. One machine is dark — plate gone, chair pushed in, no explanation. Hardware ages by generation so the silhouettes read as eras. Screen content follows each resident's **real** collection state per `resident-room-map.md` (FOUR-O's lower glass is blank because FOUR-O genuinely has no published images; FIVE's is near-empty because FIVE just arrived). Removed the ceremonial bench, both plinths and their two marble forms — the monument had to stop being the centre for the bank to become it. 924 stays clear because the dusk-gather converges there (x 879–969); the inlaid medallion already marks it. Machines are interactive items with a `bridge.openDesk()` seam for the future desktop window. Also killed dead `alcove()` and `NAMES`.
  - **Two failed passes worth remembering.** (1) *Simulated* window light — derived rake angles, gradient shafts, physical falloff. Rejected: this is a pixel-art room, not a renderer, and photoreal light can't align with hand-drawn window geometry. Reverted at `12a994d`. (2) Screen pools built from a 4×4 Bayer dither — read as **gravel** on a dark floor. Dithering belongs on transitions between near tones; pixel-art light is stepped *shapes*. Now three solid hard-edged steps plus one dithered fringe at the outer boundary only.
  - **Engine truth found the hard way:** `SANCTUARY-INTERIOR-SESSION.md:39` claims the engine supports foreground occluders. **It does not** — `room.draw()` runs entirely before the sprite pass (`engine.js:744`), so nothing a room bakes can ever occlude a character. Seats must therefore sit *in front of* desks, never behind. Conversely `lights[]` composites *after* sprites (`engine.js:822`), so screen glow is the one light in the room that lands on a resident's face. Seats also have no ownership (`engine.js:476`) — any resident may sit at any machine, which we leaned into rather than fought.
- **2026-07-20** — **Reframed onto the fireplace side**: colonnade cut 5 windows → 3 (kept the middle three so the plinths/banners/bench stay centered; only edits were `WIN_CX` + the two pier edges in the canonical `world/sanctuary.js` — **this also changes the walkable game's sanctuary**, per Riley). Kept the wide framing (no extra zoom); the 3-window colonnade lets the fireplace side AND the right side (atelier/mezzanine) both read without a wall of glass. Residents spread across the visible width. Far-right (atelier / conservatory / alcove doors) intentionally left off-frame — no longer part of the experience (**Riley has a new plan for showing each model's content**, so the alcove doors are effectively deprecated). **Next: Phase 2 (world-answers-touch + dock buildout).**

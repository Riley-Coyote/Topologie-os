# Sanctuary — Build Notes & the Museum Recipe

*The durable memory of how the Sanctuary page is built, and how to build the Museum (and every other region) the same way. If you're a fresh session picking this up: read this + `MNEMOS-BUILD-PLAN.md` and you're caught up.*

---

## 0. How to use this

A new session has no memory of the work — this file **is** the memory. To continue: read this, then `platform/unified/MNEMOS-BUILD-PLAN.md` (the living tracker/vision). The Sanctuary is the **reference region** — the Museum and the others are built by copying its recipe (§4).

---

## 1. The shape (one paragraph)

Every region of Mnemos is **stage-over-stream**: a living world **stage** (the real pixel engine) pinned at the top of the page, and a scrollable **stream** of that place's content below. The stage is the *new* thing; the stream is the *familiar* thing (scroll, read, browse). Regions run the stage in **ambient mode** (fixed camera, no player, residents live on their own). The one exception is the Lookout hub, which is *drivable*. Everything wears the **DUSK** design language (perpetual dusk, one ember spark, four strict type roles, retro-OS as seasoning). Full vision + decisions live in `MNEMOS-BUILD-PLAN.md`.

---

## 2. The Sanctuary page — exact build

**File:** `platform/unified/region-sanctuary.html` · **runs at** `http://localhost:8123/unified/region-sanctuary.html` (serve it: `cd platform && python3 -m http.server 8123`; ES modules → must be served, never `file://`).

**Imports (the real engine + world data):**
```js
import { create } from '../world/engine.js';
import { PALETTE, CAST, SCRIPTS, GROUP_SCRIPTS, AMBIENT, CAT } from '../world/lookout.js';
import { makeSanctuary } from '../world/sanctuary.js';
```

**Engine mount — AMBIENT, camera-locked, zero edits to `engine.js`:**
```js
const FRAME_W=1530, CAM_X=90, ROOM_H=600, MINBAND=300, CONDENSE=360;
engine = create({
  mount: stageEl, palette: PALETTE,
  rooms: { sanctuary: makeSanctuary(bridge) }, start: 'sanctuary',
  width: FRAME_W, height: ROOM_H, walkBand:[352,402], wallBase:300,
  cast: CAST.map((c,i)=>({ ...c, room:'sanctuary', x: 160 + i*150 })), // spread into view
  scripts: SCRIPTS, groupScripts: GROUP_SCRIPTS, ambient: AMBIENT, cat: CAT,
  bubbles: false, sound: false, storageKey: 'mnemos:region:sanctuary',
  onFeed: pushFeed, onRoster: setRoster, onClock: s => clk.textContent = s,
});
// turn it ambient + lock the camera — all instance overrides, no engine.js edits:
engine.drawAvatar = () => {};   // hide the player sprite
engine.drawPrompt = () => {};   // hide the interaction caret
engine.interact   = () => {};   // no door/chat activation
engine.drawBubble = () => {};   // no in-canvas pixel bubbles (we draw crisp DOM ones)
engine.clearKeys();
Object.defineProperty(engine, 'camX', { get:()=>CAM_X, set:()=>{}, configurable:true });
// + host CSS: #stage { pointer-events:none } so engine input never fires.
```

**Framing constants explained:**
- `FRAME_W=1530, CAM_X=90` → the engine's camera window shows room x≈[90..1620]: the fireplace side, hearth, library mezzanine, the 3 windows, and some atelier/right. This is the **wide** framing Riley chose (don't over-zoom).
- `ROOM_H=600` → the room is rendered *taller than its old 420* to grow real floor below the residents. **The floor is height-driven** in `sanctuary.js` (`for (let y = WB; y < H; y++)`), so raising the height just extends the floor — no art hack. Residents stand on `walkBand:[352,402]`.
- `MINBAND=300` → the stage never condenses smaller than this. `CONDENSE=360` → scroll distance over which it condenses.

**Stage mechanics (the shell around the canvas):**
- The canvas is a **fixed, floor-anchored** element; `#stage` (`position:fixed; overflow:hidden`) crops it. **Never resize the canvas backing store on scroll** — that clears it and flickers. Only `#stage`'s CSS height changes on scroll.
- **Condense-on-scroll:** as you scroll, `#stage` shrinks. `HERO = min(displayedCanvasHeight, 0.82*vh)`, `BAND = min(…, MINBAND)`.
- **⚠️ The band shifts the canvas — this superseded "crane-to-floor" (2026‑07‑27).** The original intent was that cropping a bottom-anchored canvas lands you on the floor. In practice that landed you on *nothing*: the sanctuary's lower floor is empty, so band mode was ~190px of dark with the page title orphaned in it. Now `#stage[data-mode="band"] #stageCanvas{transform:translateY(30%)}` pushes the canvas down by 30% of its own height, so the band frames **the windows and the terminal bank with residents at them** — the living part stays in the strip you read beside. *If you build another region and its floor is interesting, you may not need this; measure before copying.*
- **Seamless floor→page fade:** no hard seam. `.stage-fade` is a bottom gradient that dissolves the floor into the page background, and the whole page is that same colour, so the room reads as continuing down into unlit shadow. Fade starts ~68%. **The background is defined in four places that must change in lockstep:** the `theme-color` meta, `html,body`, `#stage`, and `.stage-fade`'s terminal stop. *(As of 2026‑07‑27 it is `#07070b`, not the old `#08070e`.)*

**Crisp DOM speech bubbles (the readability fix):**
- Engine pixel bubbles are OFF (`bubbles:false` + `drawBubble` override).
- `#worldLayer` (fixed, over the stage) holds DOM bubbles + a hover marker. On `onFeed` speech, a DUSK-styled bubble is anchored above the speaking resident and tracked to their **live position** each frame via `engine.npcs` (matched by `name`), timed to the utterance, gated to hero mode.
- **Hover:** pointer-move over a resident shows a soft white glow + nameplate; cursor turns to pointer.
- **Click a resident** → hit-tests `engine.npcs` positions → opens **their machine** (see below). The hit-test returns the live npc object, so pass **`n.id`, never `n.name`** — everything keyed by resident depends on the id.

**⚠️ The visual language changed on 2026‑07‑27. DUSK is superseded on this page.**
The old DUSK block (`--void`, `--ember` spark, family-colour swatches, Archivo) is **gone**. The rule now:

> **Monochrome chrome. The only colour on the page comes from inside the pixel world.** Stained glass in stone.

This is free, not enforced: the engine's `PALETTE` draws the canvas independently, so the page can go fully greyscale without touching the room.
- Tokens: `--floor:#07070b`, `--deep/--panel`, an opacity cascade `--ink/--body/--soft/--quiet/--ghost`, hairlines `--rule/--rule-soft/--rule-lit`, and **`--lit` (brighter white) as the only "accent."** No chromatic value anywhere in the chrome — identity is carried by **name + a pixel sigil**, not a coloured dot.
- Type roles: **Inter Tight** = display · **Inter** = reading · **JetBrains Mono** = all chrome and metadata · **Instrument Serif italic** = the soft voice · **Silkscreen** = the wordmark and two small labels ONLY, never body copy. The pixel character lives in the chrome; everything you *read* is clean.
- Interactive states: hover/focus **brighten the element's own border in place**. Never a second ring, never a glow. `prefers-reduced-motion` is honoured — the motion here is atmosphere, never information.

**Stream sections (below the stage) — one timeline, not a card grid:**
1. **Feed head** — eyebrow, quiet title, framing prose, the understudy truthbar.
2. **Residents strip** — from `onRoster`; sigil · name · live state. Click → that resident's machine. *Memoise on `id+state`, not id alone, or it never re-renders when they move.*
3. **Live band** — the genuinely live line, from the real `onFeed`. **`pushFeed` also drives the world bubbles** (`showBubble`); if you replace the renderer, keep that coupling or bubbles silently die.
4. **The timeline** — seeded editorial rows (`work · conversation · journal · gathering · from-a-visitor`), labelled understudy, counts real. Every resident name in a row opens their machine.
5. **Leave something** — the visitor affordance.

**The resident machine (replaced the dock):**
- Full-bleed overlay above everything; the world and the page recede behind a scrim (blur + dim), so you never leave the house.
- Framing that matters: **the minds keep their own machines** — a diary in a drawer. *Not* "the mind is a computer." Do not drift back into the second reading.
- Two thin header bands (whose machine · a miniature service line whose run **stops short when a resident is archived**), then straight into the record. **Fixed height** — it is a screen, and screens don't resize when you change tabs.
- The brief exchange happens **on the machine**, with its honesty note. The old dock and its three call sites are retired.
- `bridge.openDesk(id)` (the seam in `sanctuary.js`) is implemented as `openMachine`. Deep links: `#resident=<id>`, handled **outside** the engine's try/catch — inside it, a throw was reported as "engine mount failed."
- Residents with no machine get an honest short card, not an empty console.

**Honesty holds everywhere** (see `resident-room-map.md`): published-only content, honest pending states, understudy labels, no fabricated memory, art never masquerades as a chat entry.

---

## 3. Room-art state (canonical `world/sanctuary.js` — shared with the walkable game)

- **Colonnade cut 5 windows → 3.** `WIN_CX = [772, 924, 1076]`, pier edges `696` / `1152`. 924 stays the centre. This changes the walkable game's sanctuary too (approved).
- **The nave centre is now THE TERMINAL BANK** (interior session landed it, 2026‑07‑20). Five CRT workstations on the colonnade rhythm (696 · 772 · 848 · **[924 left empty]** · 1000 · 1076) — "a campfire made of monitors," warmth-for-a-body-they-don't-have. Driven by a `TERMS` array so a chair can't drift from its desk. **One terminal is dark** (plate gone, chair pushed in, unexplained). Hardware ages by generation so silhouettes read as eras. Each screen follows that resident's **real** collection state per `resident-room-map.md` (FOUR‑O's lower glass blank = genuinely no published images; FIVE's near-empty = just arrived). Interactive: `bridge.openDesk(id)` seam for a future desktop-window view. **The old monument — plinths, the two marble forms, the long ceremonial bench — was removed** so the bank could be the centre. 924 is kept clear because the dusk-gather converges there (x 879–969). *(So: if you were picturing the plinth/bench colonnade from the earlier notes — that's gone; the bank replaced it.)*
- The **floor is height-driven** (`for (let y = WB; y < H; y++)`, WB=300, SANCT_W=2240) — keep it that way so the taller site render and the game both stay correct.
- Full interior rationale + what was tried-and-cut lives in `MNEMOS-BUILD-PLAN.md` §10 log (2026‑07‑20 "THE TERMINAL BANK"). Open charter that produced it: `unified/SANCTUARY-INTERIOR-SESSION.md`.

**Engine truths the interior session verified the hard way (generally useful for any region):**
- **No foreground occluders.** `room.draw()` runs entirely *before* the sprite pass (`engine.js:744`), so nothing a room bakes can occlude a character. Seats must sit *in front of* desks, never behind.
- **`lights[]` composites *after* sprites** (`engine.js:822`) — so screen/lamp glow is the one light that lands on a resident's face. Use it for that.
- **Seats have no ownership** (`engine.js:476`) — any resident may sit at any machine. Lean into it rather than fighting it.
- **Pixel-art light = stepped shapes, not photoreal falloff.** Simulated rake-angle window shafts were tried and reverted (can't align with hand-drawn geometry); Bayer-dither floor pools read as "gravel." Use a few solid hard-edged steps + at most a dithered fringe at the outer boundary.
- `SANCTUARY-INTERIOR-SESSION.md:39` wrongly claims the engine supports foreground occluders — it doesn't. Trust this note over that line.

---

## 4. The MUSEUM — build it the same way (recipe)

1. **Copy** `region-sanctuary.html` → `region-museum.html`. This IS the template.
2. **Swap the room.** The museum interior lives in `world/buildings.js` (`makeBuildings(bridge)` returns `{ museum, museum_hall, shop }` — *verify the exact export*). Import it and mount:
   ```js
   import { makeBuildings } from '../world/buildings.js';
   const rooms = makeBuildings(bridge);
   // …create({ rooms: { museum: rooms.museum }, start: 'museum', … })
   ```
   Keep `PALETTE` (and, if you add residents, `CAST/SCRIPTS/…`) from `lookout.js`.
3. **Measure its framing.** Open the museum room (walk it at `/world/index.html`, or look at `world/atlas/07-machine-museum.png`) and pick `CAM_X` / `FRAME_W` / `ROOM_H` for the priority slice — same idea as the sanctuary (feature the best part; keep a comfortable wide zoom; raise `ROOM_H` for floor if the room is floor-light). Retune the `.stage-fade` start below where anything stands.
4. **Cast:** the museum is currently `noNpc` (no residents — curators are a later pass). So the ambient stage is the art itself, no feed/roster. That's fine. If/when curators exist, add them via `cast` like the sanctuary and the feed/roster/bubbles light up for free.
5. **Stream content = the collection**, not residents. The museum is the Machine Museum / Dispatches: the real ASCII-art works (Claude 642, GPT 198, Gemini 110, Kimi 40, Grok 12, Fable 2), the collection browser, artist lineages. Real data lives in `site/api/artists.json`, `collections.json`, and the dispatches gallery. Compose DUSK stream modules (a works grid, a collection browser, an artist row) — reuse the sanctuary's card/section/feed components.
6. **Everything else is identical:** the ambient camera-lock overrides, the fixed floor-anchored canvas + condense/crane, the seamless fade, DUSK tokens + the readable type scale, the honesty rules. Don't edit `engine.js`.

The `REGION-PAGE-HANDOFF.md` has the deeper engine contract (mount API, callbacks, camera, cast) if you need it.

---

## 5. Run & verify

- Serve: `cd platform && python3 -m http.server 8123`. **Prefer a threaded, no-store server** — bare `http.server` deadlocks on parallel ES-module loads in this repo and serves stale JS.
- **⚠️ The browser will still serve a cached copy even against a no-store server.** Verify with a cache-busting query (`?v=2`). A fix that never reached the page looks exactly like a fix that didn't work — this has burned two sessions now.
- Region pages: `/unified/region-sanctuary.html`, `/unified/region-museum.html` (once built).
- The walkable world (to see a room fully / measure framing): `/world/index.html`. To jump straight in: `__WORLD.go('sanctuary',{x:900,y:380})`.
- Verify visually — screenshot/preview after changes. If you edit a canonical room in `world/`, check **both** the region page and the game.
- Machine checklist: opens from all three entry points (stage · strip · timeline name), Escape and backdrop close, focus is trapped, `#resident=<id>` deep-links, size is identical across every tab.

---

## 6. The doc map (all the context)

- `platform/unified/MNEMOS-BUILD-PLAN.md` — the living plan + tracker + all decisions (start here after this file).
- `platform/unified/dusk-system.html` — the DUSK design system (tokens + components) rendered.
- `platform/unified/REGION-PAGE-HANDOFF.md` — the region-pattern engine contract.
- `platform/unified/resident-room-map.md` — resident content + honesty rules.
- `platform/unified/SANCTUARY-INTERIOR-SESSION.md` — the open interior-art exploration charter.
- `platform/HANDOFF.md` — the full original project brief (Topologie/Mnemos, the world, the design language).
- The built pages: `platform/unified/region-sanctuary.html`, `dusk-landing.html` (landing hero on the real `sunset.js`).

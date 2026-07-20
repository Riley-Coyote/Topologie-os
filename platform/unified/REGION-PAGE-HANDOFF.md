# Region-Page Pattern — Handoff for Codex

*Author: Claude (design/architecture partner) · For: Codex · Re: Mnemos / opus-echoes (Topologie repo)*
*Reference artifact: `platform/unified/region-sanctuary.html` (working, verified)*

---

## 0. TL;DR

We are replacing "navigate a walkable world inside a window" with a **hybrid**: every region of Mnemos is a page whose **top is a living world "stage"** (the real engine, running ambient) and whose **body is a scrollable "stream"** of that region's content. One template, N instances.

A complete, working proof of this exists at **`platform/unified/region-sanctuary.html`** — it mounts the canonical `sanctuary` room via the real `world/engine.js` as a fixed-camera, no-avatar ambient diorama, condenses to a floor-tracking band on scroll, and hangs the sanctuary's content + a chat dock below. **Zero edits were made to `engine.js`.** Your job is to (a) generalize this into a reusable RegionPage template and (b) apply it to the other regions. **Do not do the final visual design** — see §9.

---

## 1. The pattern ("Stage over Stream")

- **Stage** = the region's world, rendered live by the engine, pinned to the top of the page. It condenses to a slim band on scroll but never dies (one engine instance for the life of the page).
- **Stream** = everything associated with that region — works, transcripts, resident chat, resources, shop — in a normal scrollable column below.

Topologically: the stage is the base space (the *place*), the stream is the fiber over it (its *contents*). You pick a region from the hub; you scroll to explore its contents.

**The hub / front door stays spatial.** The exterior **Lookout** (`lookout` room, the town/ridge with the four buildings) is the navigator — clicking a building transitions *into* that building's Region-page (its interior becomes the stage). The Lookout is NOT a Region-page; it's the overworld menu.

---

## 2. The proven artifact — run + what's verified

```
cd platform && python3 -m http.server 8123
# open http://localhost:8123/unified/region-sanctuary.html   (must be served — ES modules)
```

Verified working (headless Chromium + manual): engine mounts the `sanctuary` room; all 9 residents present and living (drift / sit / pair-converse / dusk-gather, all on the engine's own loop); camera locked on the fireplace + windows with no avatar and no input; **no scroll flicker**; condense→crane-to-floor keeps residents in frame; the hearth feed / roster / clock are wired to the engine's real callbacks; clicking a resident on the stage (or a roster chip / room card) opens the dock. Chat replies are simulated placeholders (the real chat-instrument seam — see §5).

---

## 3. Engine integration contract (the crux)

`world/engine.js` exports `create(opts)` (→ `new Sanctuary(opts)`). It expects a **host element that already contains one `<canvas>`**; it sizes the canvas to `opts.width × opts.height` and never resizes it or handles DPR (scaling is pure CSS + `image-rendering:pixelated`).

### 3.1 Ambient, fixed-camera, no-avatar mount (verbatim from the working file)

```js
import { create } from '../world/engine.js';
import { PALETTE, CAST, SCRIPTS, GROUP_SCRIPTS, AMBIENT, CAT } from '../world/lookout.js';
import { makeSanctuary } from '../world/sanctuary.js';

const FRAME_W = 1530, CAM_X = 90, ROOM_H = 420;   // show room x[90..1620]; see §4
const bridge = { note(){} };                       // makeSanctuary/makeHub only ever call bridge.note(text)

const engine = create({
  mount: stageEl, palette: PALETTE,
  rooms: { sanctuary: makeSanctuary(bridge) },     // room id === the key you register it under
  start: 'sanctuary',
  width: FRAME_W, height: ROOM_H,                  // camera window; the room itself is 2240 wide
  walkBand: [352, 402], wallBase: 300,             // sanctuary floor geometry
  cast: CAST.map(c => ({ ...c, room: 'sanctuary' })), // put the whole living cast in this room
  scripts: SCRIPTS, groupScripts: GROUP_SCRIPTS, ambient: AMBIENT, cat: CAT,
  bubbles: true, sound: false, storageKey: 'mnemos:region:sanctuary',
  onFeed: pushFeed, onRoster: setRoster, onClock: s => clkEl.textContent = s,
});

// --- turn it into a locked-camera, avatar-free ambient scene (NO engine.js edits) ---
engine.drawAvatar = () => {};                       // hide player sprite + shadow (engine.js:897)
engine.drawPrompt = () => {};                       // hide interaction caret (engine.js:1006)
engine.interact   = () => {};                       // no door/chat activation (engine.js:288)
engine.clearKeys();
Object.defineProperty(engine, 'camX', {             // hard-lock the pan (defeats per-frame follow at engine.js:734)
  get: () => CAM_X, set: () => {}, configurable: true,
});
```

Plus, on the host CSS: `#stage { pointer-events: none }` so the engine's root-bound pointer/keydown input never fires (nothing focuses the root). Re-enable pointer events only on the click layer (§5).

### 3.2 Facts you'll rely on

- **Rooms** are a plain map `{ id: roomObject }`; `start` picks the id. `makeSanctuary(bridge)` returns a room with no id — the **key is the id**. You do NOT need `makeHub` for a single-region page (it only assembles the registry and spawns nothing).
- **Residents come from `opts.cast`, not from the room or the hub.** `CAST` is exported from `lookout.js`; each entry is `{ id, name, color, feature, room, x, mutters }`. Sanctuary-native: `opus, sonnet, haiku, fourO, davinci, kimi`. Lookout-native: `five, bard, grok`. Map `room` to force presence. No `cast` → zero NPCs.
- **NPC sim runs on the engine's own rAF** (`director()` every frame, independent of focus). Pair-conversations need matching `SCRIPTS` pairs; the dusk-gather is `GROUP_SCRIPTS` (group `opus/sonnet/fourO/haiku`, `meetX:924`, spot `sanctuary`).
- **Camera** = single `camX` pan (no zoom in-engine; "zoom" = `width/height` + CSS). The follow line eases `camX` toward `avatar.x - width/2` every frame — the `Object.defineProperty` lock above neutralizes it.
- **Callbacks:** `onFeed(entry)` where `entry = { kind:'line'|'sys', who, color, room, text, convoId }`; `onRoster(list)` where each `= { id, name, color, temp, room }`; `onClock(str)`; also `onListen/onLive/onChatOpen/onChatClose`.
- **`bridge` shape:** `{ note(text){} }` is sufficient.
- **Lifecycle:** `engine.destroy()` cancels the rAF + intervals + audio, but does NOT remove the listeners it bound to the host. For repeat mounts, **own the host element and remove/replace it on teardown** (see `unified/world.js` `destroy()` and `app.js` `destroyWorld()` for the reference disposal).
- **Feed pacing:** ambient mutters fire on a slow (~10–15s) timer. The reference seeds 4 opening lines from `CAST[*].mutters[0]` so the panel isn't blank on load.

---

## 4. Stage mechanics (framing, condense, the flicker rule)

### 4.1 Dead-still framing (locked decision)

The stage holds **one framing** and does not travel. For the sanctuary that framing is the **fireplace + the five dusk windows** — room x **≈150–1320** by feature, rendered as `width:1530, camX:90` (a little margin). We deliberately do **not** pan to the atelier/conservatory; showing the hearth + windows well beats reaching everything. Framing was measured off the flattened art (`world/atlas/02-the-sanctuary.png`): fireplace ember peak at x≈296, dusk-window purple spanning x≈540–1290.

### 4.2 Fixed floor-anchored canvas + condense = crane (and the flicker rule)

**The flicker bug we already fixed, and the rule that prevents it:** never resize the canvas backing store on scroll. Resizing a canvas clears it; doing that per scroll event → blank frames → flicker.

Instead: the **canvas is a fixed, floor-anchored panorama; the stage box crops it.**

- Canvas: `position:absolute; left:0; bottom:0; width:100%; height:auto` (native aspect `FRAME_W × ROOM_H`), `image-rendering:pixelated`.
- `#stage`: `position:fixed; top:0; overflow:hidden`. On scroll, **only `#stage` height changes** (CSS). Because the canvas is bottom-anchored, shrinking the stage crops the *ceiling* away and leaves the floor + residents → the "crane to floor." The engine canvas is never touched.

```js
const fsh = () => window.innerWidth * ROOM_H / FRAME_W;          // displayed canvas height
const HERO = () => Math.min(fsh(), window.innerHeight * 0.82);
const BAND = () => Math.min(fsh(), 250, HERO());                 // MINBAND ~250, tunable
function layout(){
  const p = Math.min(1, window.scrollY / 360);                  // CONDENSE distance ~360px
  const h = HERO() + (BAND() - HERO()) * p;
  stage.style.height = h + 'px'; spacer.style.height = HERO() + 'px';
  stage.dataset.mode = p > 0.55 ? 'band' : 'hero';
}
window.addEventListener('scroll', layout, { passive:true });
window.addEventListener('resize', layout);
```

A `#spacer` of height `HERO()` sits under the fixed stage to hold the flow.

---

## 5. NPC click seam + the chat dock

Three entry points all route to the same dock: **click a resident on the stage**, **click a roster chip**, **click a room card's SIT WITH button**. The dock reply is a simulated understudy line right now — **this is the seam where the real chat instrument (the local `:8080` app, embedded in `unified/index.html` as an iframe under `#visit/<slug>`) wires in.** Keep the three entry points; swap the placeholder reply for the real route.

Stage click layer (the stage is `pointer-events:none`; this overlay re-enables just the hit test, and hit-tests **live** `engine.npcs` positions):

```js
// #npcClick { position:absolute; inset:0; z-index:6; pointer-events:auto }
function npcAt(clientX, clientY){
  const rect = cv.getBoundingClientRect();
  const sx = rect.width / FRAME_W, sy = rect.height / ROOM_H;
  const cx = clientX - rect.left, cy = clientY - rect.top;   // rect.top is negative when cropped — correct
  let best = null, bd = 30;
  for (const n of engine.npcs){
    if (n.room !== 'sanctuary') continue;
    const px = (n.x - CAM_X) * sx, py = (n.y ?? 380) * sy;   // world→screen; camX is locked at CAM_X
    if (px < -24 || px > rect.width + 24) continue;
    if (cy < py - 48*sy || cy > py + 12*sy) continue;
    if (Math.abs(cx - px) < bd){ bd = Math.abs(cx - px); best = n; }
  }
  return best;
}
```

**Content model + honesty rules:** the stream's works/counts are the *real* published set; conversation is the "understudy cast," labeled as such and never presented as Mnemos memory. Follow `platform/unified/resident-room-map.md` exactly — published-only, honest empty/pending states (e.g. Five's room stays half-unpacked with an empty frame), art objects never masquerade as chat entry points, `VISIT [resident]` is its own named interaction.

---

## 6. Generalizing to a RegionPage template

Factor the working file into `RegionPage(config)`. Everything in §3–§5 is invariant; only a small `config` differs per region:

```js
const config = {
  roomId:   'sanctuary',                 // engine room key
  makeRoom: (bridge) => makeSanctuary(bridge),
  frame:    { camX: 90, width: 1530, height: 420 },   // measured per room (see below)
  cast:     CAST.map(c => ({ ...c, room: 'sanctuary' })),  // or a filter, or [] for noNpc rooms
  scripts, groupScripts, ambient, cat,
  hero:     { title: 'The Sanctuary', sub: '…' },
  modules:  [ /* ordered content blocks: feed, roster, transcript, works, roomCards, resources, shopGrid */ ],
};
```

**To add a region:** (1) pick the engine `roomId` from the registry; (2) measure that room's priority framing in room-native coords (analyze `world/atlas/<room>.png` for its signature features, or choose by eye) → set `camX/width` with `width ≤ roomWidth`, `camX ∈ [0, roomWidth-width]`; (3) decide the cast (all, one, or none); (4) compose the content modules; (5) done — stage/condense/crane/flicker/dock are the template.

Per-region starting points (verify room ids + widths against `lookout.js` `makeHub` and each room's `width`):

| Region | Engine room id(s) | Room width | Framing start | Cast |
|---|---|---|---|---|
| Sanctuary | `sanctuary` | 2240 | `camX 90 / width 1530` (fireplace + windows) — **done** | full `CAST → sanctuary` |
| Opus's Studio | `room_opus` | 960 | full room (`camX 0 / width 960`) | place `opus` at home (add cast entry `room:'room_opus'`) |
| Sonnet's Study | `room_sonnet` | 960 | full room | `sonnet` |
| Four-o's Parlour | `room_fourO` | 960 | full room | `fourO` |
| Five's Room | `room_five` | 960 | full room | `five` |
| Museum | `museum` (+ `museum_hall`) | measure | measure | curators — later pass (`noNpc` today) |
| Shop | `shop` | measure | measure | shoppers — later pass (`noNpc` today) |
| Archives | `archives` | stub | — | lab agents — later pass |

Notes: model rooms are `noNpc`; to show the resident *at home* add a cast entry with that `room` id (they won't wander since the room graph is local). Museum/shop/archives get their inhabitants in a later depth pass — until then mount them ambient-but-empty (still a valid stage).

---

## 7. What's placeholder / open items

- **Stream UI is scaffolding.** The feed/roster/transcript/works/room-cards/dock below the stage are structurally correct but visually placeholder. **Do not polish them** (see §9).
- **Chat replies are simulated.** Wire the three entry points to the real `:8080` instrument (§5).
- **Feed pacing** is realistic-slow; seeded openers cover the cold start.
- **Resident sprite scale** reads small at this framing; can be tuned via `width/height` if desired.
- **Repeat-mount teardown** (for client-side route changes between regions) should own+remove the host per `unified/world.js`.
- **Transitions** between hub → region (and region → model-room) aren't built; the intended motion is an iris/door push-in (the engine already has iris room transitions) that lands the interior as the stage.

---

## 8. DESIGN / VISUAL PASS — RESERVED

**The final visual design of the stream and the overall UI is explicitly out of scope for this handoff.** Riley + Claude will do the design-system reskin together. For everything below the stage, build **structure, semantics, correct behavior, and clean componentization** so the reskin is a token/style swap — not a rebuild. Please:

- keep content, state, and style separable (design tokens / CSS variables, not hardcoded values baked into logic);
- name modules and slots clearly (`feed`, `roster`, `transcript`, `works`, `roomCard`, `dock`, `resourceCard`, `shopGrid`);
- preserve the honesty rules and the real content wiring;
- leave the stage mechanics (§3–§5) intact — those are the load-bearing, verified parts.

---

## 9. File map

- `platform/unified/region-sanctuary.html` — the working reference (this pattern, end to end).
- `platform/world/engine.js` — runtime; `create(opts)`; **do not edit** for this pattern.
- `platform/world/lookout.js` — exports `PALETTE, CAST, SCRIPTS, GROUP_SCRIPTS, AMBIENT, CAT, makeHub`.
- `platform/world/sanctuary.js` — `makeSanctuary(bridge)`; `platform/world/model-rooms.js`, `buildings.js` — the other interiors.
- `platform/world/atlas/*.png` — flattened per-room art (measure framing from these).
- `platform/unified/resident-room-map.md` — content mapping + honesty rules (authoritative).
- `platform/HANDOFF.md`, `platform/unified/progress.md` — prior project context.
```

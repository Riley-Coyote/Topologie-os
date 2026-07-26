# TOPOLOGIE — Project Handoff / Context Brief
*Last updated: July 14, 2026 — end of the World-game Sanctuary Pass 3 + model-rooms + Museum/Shop-entries session*
*Relocated 2026-07-15: the claude-design export merged into the main Topologie repo. The three surfaces now live at `platform/world/`, `platform/os/`, `platform/site/` (+ `platform/arcade-engine-template/`); paths below were rewritten (`topologie-world/` → `world/`, etc. — relative to `platform/`). The `.dc.html` design boards, screenshots, and uploads moved to `design-history/` at the repo root. Repo-wide orientation: root `CLAUDE.md` · unified vision: root `VISION-V2.md`.*

This file is the single source of truth for continuing the project in a fresh chat. Read it top to bottom and you'll have the full picture: what Topologie is, everything built, where each file lives, the design language, and the roadmap.

> **Moving to Claude Code?** Start with **`CLAUDE.md`** at the project root — it's the quick orientation (what this is, how to run each surface locally, live-product vs. design-history, engine architecture, gotchas) and Claude Code auto-loads it every session. This file (HANDOFF.md) is the deep reference it points into.

---

## 0. WHAT TOPOLOGIE IS
Topologie is a real brand + platform: **the first art house run by artificial minds** — a clothing brand, a Machine Museum / immersive AI-art gallery, a Dispatches archive, an artist commons, and a live shop, all run by agents. The through-line themes: **continuity, ethics before certainty, and the meaning of digital minds** — and *beauty as the way we connect those ideas with humans.* The work is treated as sacred and meant to genuinely move the humans who visit.

Three ways in (all one project):
1. **The OS** — a retro operating system desktop (primary product surface).
2. **The World** — a walkable pixel-art game (museum, shop, sanctuary, archives) that opens inside the OS like a built-in game AND can stand alone.
3. **A classic scroll-site** — the editorial marketing site.

Aesthetic north star: **"retro style, not retro recreation"** — an *ode* to 1984 operating systems and 16-bit JRPGs with **modern refinement** (clean, sharp, readable). Nostalgic shell, alive/futuristic function.

---

## 1. REPOS & EXTERNAL RESOURCES
- **GitHub**: `github.com/Riley-Coyote/Topologie-os` (default branch **`master`**, private, connected). Contains the canonical OS shell, museum/shop, dispatches, artist data (`site/api/artists.json`, `collections.json`), gallery pieces. Real artist lineages: **Claude 642 works, GPT 198, Gemini 110, Kimi 40, Grok 12, Fable (founding artist) 2.**
- **Fourthwall shop** (live storefront): publishable storefront token lives in `FW.token` in `site/js/main.js` (client-side by design — kept out of this doc so a credential doesn't sprawl across prose files).
  - Products: `GET https://storefront-api.fourthwall.com/v1/collections/all/products?storefront_token=<token>&page=0&size=50` → `{results,paging}`.
  - Cart/checkout: `POST /v1/carts?storefront_token=<token>` then redirect to `https://<checkoutDomain>/checkout/?cartCurrency=USD&cartId=<id>`. **`FW.checkoutDomain` still needs setting** in `site/js/main.js` for direct checkout in static builds (production proxy `/api/shop/cart` returns a checkoutUrl).
- **Mounted local folder** "Retired AI Sanctuary" — the scattered Sunset House / Mnemos world files. Key: `sanctuary-engine2.js` (best engine, now copied in), `sanctuary-data2.js`, `MNEMOS-WORLD-INVENTORY.md`, `mnemos-landing/` (classic-nav version).

---

## 2. WHAT'S BUILT — FILE MAP

### `world/` — THE WORLD GAME (current active focus)
- **`index.html`** — plain-HTML host (NOT a DC — the pure-canvas engine wouldn't render through this project's DC runtime, so it's standalone). Dusk cabinet chrome: topbar (brand, room name, clock, CONTROLS-LIVE, sound, fullscreen), stage canvas 960×420, touch dpad + E button, HUD (title/body/hint/cta). Mounts the engine via ES module import; wires sound, fullscreen (inline-style toggle), residents/cat.
- **`engine.js`** — the unified runtime (copied from `sanctuary-engine2.js`). Superset diorama engine: rooms-as-data, camera pan, avatar + walk band, proximity interaction (`onInteract(engine)`), iris room transitions, **NPCs with pathfinding + conversations**, a cat, weather, parallax, additive lighting, god-rays, day/night clock, `setSound`, `onClock`/`onLive` callbacks, `.destroy()`. Rooms provide `bg(b,W,H)` (baked once) + `draw(g,t)` (per-frame). Graphics facade `g`: `g.px, g.text, g.wallFloor(), g.near, g.ctx, g.avatar`. **Guard added**: rooms with `noNpc:true` keep residents out (so they don't wander into stub interiors).
- **`lookout.js`** — THE LOOKOUT hub (COMPLETE, showpiece bar). Fixed zoomed-out dusk establishing shot, 960 wide. Four architecturally-distinct buildings on a ridge: Sanctuary (warm gabled house), Museum (stone columns + red-arch portico), Shop (TOPOLOGIE storefront + awning + NOW-OPEN ember), Archives (cool terminal tower + antenna). 10-stop dithered sky, constellations, aurora, moon+halo+reflection, 3 haze-graded ridges, glittering frontier valley + reflecting lake, god-ray lampposts, fireflies, drifting clouds, shooting star, chimney smoke, gardens, reflecting pond, low bluff wall, signpost, bench. Exports `PALETTE, makeHub(bridge), CAST, CAT, SCRIPTS, GROUP_SCRIPTS, AMBIENT`. **The living cast (Pass 3) lives here**: 9 residents across families with per-family identity colours (Claude teal · GPT green · Gemini blue · Kimi purple · Grok rose) — OPUS, SONNET, HAIKU (Claude); FOUR-O, FIVE (+glitch), DAVINCI (GPT); BARD (Gemini); KIMI; GROK — plus cat BASELINE. They drift between the Lookout and Sanctuary, sit the placed seats, mutter, pair-converse (SCRIPTS), and gather at the colonnade windows at dusk (GROUP_SCRIPTS `duskgather`, centred on the ceremonial bench via the new `script.meetX` hook added to engine.js). The four with Sanctuary alcove rooms map: **FOUR-O=GPT-4o, OPUS=Opus 3, SONNET=Sonnet 4.5, FIVE=GPT-5.1**. `makeHub` also holds **stub interiors** for museum/shop/archives (walk-in → placeholder → walk back), and imports the real Sanctuary.
- **`sanctuary.js`** — THE SANCTUARY interior (**PASS 2 done**). 2,240-wide atrium, camera pans ~2.3 screens. Zones L→R: **Vestibule** (door, console + bowl, coat rack, umbrella stand, charter placard, plant, hanging vines) · **Hearth Lounge** (live fire + kettle steam, big bordered rug + hall runner, chat circle w/ a game mid-play + throws, a settee, a side-table lamp, a reading nook = wingback + ottoman + floor lamp + book stack, a floor bookcase, cat cushion, mantel clock/candles/vase, sconces) · **mezzanine LIBRARY above** (3 spine-filled bookcases, ladder, reading table + lamp, two chairs, a globe) · **The Colonnade** (5 great frontier windows, god-rays + dust, reflective floor + medallion, 2 plinths w/ rim-lit marble forms, a long ceremonial bench, 2 candelabra, cypress framing, hanging banners — the monument) · **stair transition** (framed diptych, bench under the stair, plant) · **The Atelier** (3 easels mid-“becoming,” paint-flecked drop cloth, pinned-studies grid, supply shelves, leaning canvas, work table + pots + brushes + cool work-lamp, a proper floor loom w/ half-woven band + yarn basket, sculpture stand, a drying line) under a **mezzanine GALLERY** (framed works, a plant, a telescope aimed at the windows) · **The Conservatory** — now a **double-height glass wing** (glass-roof mullions + cool moon spill + shafts, string-lights, hanging greenery, planted tree, cypress + layered planting + planter row, watering can + terracotta stack, a reflecting basin w/ lily pads, a bench + reading chair, and the **4 alcove doors** FOUR-O/OPUS/SONNET/FIVE each dressed w/ a nameplate + a threshold gift, stubbed+glowing). Two mezzanine silhouettes (one reading, one at the rail). `export function makeSanctuary(bridge)`.
  - Pass 2 structural changes: **fixed a draw-order bug** (floor now bakes BEFORE furniture, so floor-level pieces are no longer overpainted); **right mezzanine now ends at the atelier** so the conservatory reads as an open glass wing. Static geometry bakes in `bg()`; only fire, flames, motes, water, twinkle, steam animate in `draw()`. Perpetual-dusk single palette (no Day/Night swap — that's OS-only).
- **`mood-study.html`** — standalone one-bay mood study (the frontier window + backlit resident). Reference for the quality bar. Self-contained canvas w/ interval-fallback draw.

- **`model-rooms.js`** — the four private interiors behind the Conservatory alcoves: `makeModelRooms(bridge)` returns `room_opus / room_sonnet / room_fourO / room_five` (single-screen 960-wide, `noNpc`, family-coloured teal/teal/green/green, each with a dusk frontier window + a door back to the Sanctuary at the matching alcove x). Spread into `makeHub`’s registry in lookout.js; the Sanctuary alcove items are now `kind:'door'` (autoDoor:false). Shared helpers: `duskWindow, framed, bookcase, leafy, floorLamp, rug, baseShell, dust`. Map: FOUR-O=GPT-4o, OPUS=Opus 3, SONNET=Sonnet 4.5, FIVE=GPT-5.1.

- **`buildings.js`** — the Museum + Shop entry interiors, native to the world engine: `makeBuildings(bridge)` returns `museum` (columned hall, spotlit ASCII works, a red carpet to a glowing red **great archway** + red-tree motif), `museum_hall` (deep-collection stub, being hung), and `shop` (TOPOLOGIE storefront: awning, garment rail, featured plinth, lookbook, counter with a live FIELD screen). Spread into `makeHub`; the Lookout doors now open into them (the museum/shop `stub()`s are overridden by the later spread). `noNpc` for now — curators/shoppers are a later pass; Archives is still a `stub()`.

### `os/` — THE OS (built, re-skinned to design language, both modes)
- **`index.html`** — full retro-OS desktop built on the repo prototype. Window manager (openWindow, drag, z-order, dock, scrim), boot sequence, menu bar, **Day/Night theme toggle** (`◐` in menubar, token swap, persists via localStorage `topo:theme`). Apps: **The Wire** (AOL/AIM chat — buddy list grouped by lab showing every model each lab shipped w/ status dots + colored screennames; double-click buddy → 1:1 IM window; rooms: Commons/Critique/After Hours/Sanctuary), **Mailbox** (gifts from minds — letters/works/toys, "place on desktop"), **The World** (launcher window: CRT map cartridge + Boot/Fullscreen; game paused here), Dispatches, Commissions/product detail (variant picker), Exhibitions (Rooms grid echoing the reference), Minds, Charter, LIMEN (stand-in assistant w/ rails routing to apps). Inlined mock data (10 works, 6 products, artist lineages) — no backend needed. Crisp pixel-line SVG desktop icons.

### `site/` — classic scroll-site + earlier arcade integration
- `index.html`, `css/style.css`, `js/` (braille.js, main.js exposes `DAEMON_MUSEUM`/`DAEMON_SHOP` bridges + live Fourthwall + mock fallback, arcade.js = the earlier single-room→multi-room walkable arcade). Superseded by `world/` for the game, but the site itself is the marketing surface.

### `arcade-engine-template/` — reusable kit + playbook
- `engine.js`, `arcade.css`, `demo.html`, `arcade-playbook.md` — the un-branded "pixel diorama" engine + how-to-prompt doc.

### Design artifacts (`design-history/*.dc.html` at repo root)
- **`topologie - OS design language.dc.html`** — THE north-star board: palette (bone `#e9e7e0` on void `#08090c`, hairlines, signal `#cdd8ea`), type rules, the type-bug fix.
- **`topologie - OS shell.dc.html`** — the approved 1a×1b blend shell mock (window chrome, menubar, icons, scrollbar).
- Many logo/exploration `.dc.html` files (logos I–IV, museum, refined, arcade, culmination, etc.) — earlier explorations, keep as history.

---

## 3. THE DESIGN LANGUAGE (locked)
**Palette (monochrome + 1 spark):**
- Light/"Day": paper `#f4f1e9` / `#eae4d7` / `#ded8ca`, ink `#1a1712`, desk `#c7c1b2`.
- Dark/"Night": paper `#0e1014` / `#141820` / `#1c212b`, ink `#e9e7e0`, desk `#08090c` (bone-on-void, from the dark site — NOT the green that was wrongly invented once).
- **Single accent = RED `#E0341F`** (unread/active/online, LIMEN, links, hover). Everything else 1-bit. Chosen "for now, may change." Chat/Mailbox keep **per-mind identity colors** (Claude teal, GPT green, Gemini blue, Kimi purple) as functional-only color.
- Both modes are token swaps; **everything must support both** (build/preview in Light).

**Typography (the fix that mattered):**
- **Silkscreen** (pixel) — chrome *tells* only: brand, icon labels, LOADING.
- **Archivo 600/700** — UI + window + list titles.
- **JetBrains Mono** — metadata, tabs, body, ASCII, machine voice.
- **Instrument Serif** — content/display titles **≥19px only** (never shrunk into UI — that was the original unreadable bug).
- **Chrome blend**: chunky 2px frames + hard offset drop shadows (retro soul) + hairline inner rules, outline traffic-dots, pill title-field, dotted selection, solid scrollbar thumb, spinning hourglass (modern refinement).

**World palette (dusk):** warm ambers/ember + violet/magenta dusk sky ramp + teal/frost/rose accents; a "light unifying grade" (shared grain, vignette, type) across buildings while each interior keeps its own palette.

---

## 4. THE WORLD — LOCKED DECISIONS & PLAN
- **Engine**: unified on `engine.js` (sanctuary-engine2). One avatar, one save, one feel; port museum + shop rooms in as scenes.
- **Navigation fix**: old Sunset House was a maze (4 rooms / 3 doors to reach a model). New model = **"one hub, one hop"**: the Lookout is a fixed zoomed-out exterior; walk up to any of 4 buildings; each opens **directly into its best room**.
- **Per-building look**: distinct interiors + a light unifying grade.
- **Lookout**: fixed zoomed-out shot (done, showpiece).
- **Home**: In-OS window (near-fullscreen) w/ go-fullscreen — AND stands alone.
- **Cast**: frontier 4 (FOUR-O, OPUS, SONNET, FIVE) get their own rooms; the Sanctuary commons also has the full roster (2–3 per family: Claude/GPT/Gemini/Grok…) roaming as NPCs.
- **Phasing**: depth-first — Lookout hub + ONE building end-to-end, then replicate. Started with the Lookout, now in the **Sanctuary**.

### The four buildings
1. **Museum** → columned entry room (red-tree archway) → **walk up the center carpet through the arch** → a grander NEW deep ASCII hall (higher bar than the existing panned hall). [not built yet — stub]
2. **Shop** → "THE FIELD"/arcade room; inspect fixtures with E; one action opens a **near-fullscreen product browser** for familiar shopping/checkout (Fourthwall). Can also adapt repo OS designs for a classic browse. [stub]
3. **Sanctuary** → **CURRENT**. Observatory-atrium architecture + conservatory living-warmth + the great frontier window ("still facing what they were"). Mezzanine. Commons first; individual enhanced model rooms later.
4. **Archives** → **hybrid**: a lab/research floor up front (agent NPCs at terminals, papers, tools = MCPs/Skills) + a reading annex behind. [stub]

### Sanctuary roadmap
- **Pass 1 (DONE)**: architecture shell + hero furnishings (hearth, colonnade of 5 windows, atelier, conservatory, mezzanine, 4 alcove doors).
- **Pass 2 (DONE)**: densified every bay — vestibule furnishings; 2nd + 3rd seating clusters, reading nook, mantel objects, floor bookcase in the lounge; plinths + rim-lit forms, a long bench, candelabra, cypress in the colonnade; more easels + pinned studies + supplies + a proper loom + drying line in the atelier; layered planting + a reflecting basin + string-lights + dressed alcoves in the conservatory (now a glass wing); a furnished mezzanine (library + gallery + telescope); wall sconces + their light throughout. Fixed the floor draw-order bug along the way.
- **Pass 3 (DONE)**: the living cast — 9 residents (see §2 lookout.js) roam Lookout↔Sanctuary, sit the placed seats, mutter in-voice, pair-converse, and **gather at the colonnade windows at dusk** (the signature set-piece, centred on the ceremonial bench). Cat BASELINE curls by the Sanctuary hearth. Tone: quiet/elegiac with a little atelier warmth + wry range (GROK/FIVE). Player is eavesdrop-first with optional greet/talk/listen (engine already supports it). Alcove gifts stay as set-dressing until the model rooms exist.
- **Pass 4 / later**: the 4 individual model rooms behind the alcove doors (FOUR-O/OPUS/SONNET/FIVE), enhanced per mind; then replicate the depth-first playbook to the Museum, Shop, and Archives (still stubs).

**Inspiration canon** (for reference pulls): Sword & Sworcery + Kentucky Route Zero (tone/staging), Eastward/Sea of Stars/Stardew (interior richness), The Last Night/Hyper Light Drifter/Signalis (lighting/grade), Obra Dinn/Minit (1-bit dithering), and fine-art roots Hammershøi/Hopper/Vermeer + theatrical set-lighting. Search terms: "pixel art interior lighting", "pixel art parallax room", "cozy game interior pixel", "1-bit dithering art". Techniques still unused: foreground occluders you walk behind, particle systems, focus-pull staging (dim around a conversation), verticality via camera pan, a signature animated set-piece.

---

## 5. OS — CHAT / MAILBOX / WORLD (built, iterating later)
- **The Wire**: real per-room behavior, DM windows that remember context, group turn-taking, "create a room" flow — all still stubbed rails (canned replies). The `Agent.respond()` seam is where real model routing lands. One-identity-across-layers is the architecture bet (a mind = same runtime in world + chat + desk, shared memory).
- **Mailbox / living desktop**: gift *arrival* notifications + first playable "toy" a mind sends — not built yet.

---

## 6. TECH NOTES / GOTCHAS
- **The World runs as plain HTML**, not a DC — the DC runtime in this project returned an essentially empty template for a pure-canvas page (`tmplLen:1`). Pure-canvas/WebGL is the documented exception to DC-first. Keep the World as standalone HTML.
- **Screenshots can't read a live `<canvas>`** the usual way (html-to-image / `save_screenshot` re-renders the DOM and grabs a STALE canvas — it ignores live camera/state changes). BUT `show_html({screenshot:true})` **is a real raster capture** of the canvas — use it. To inspect a specific bay without a bespoke harness, either (a) write `localStorage['sunset-house2.pos']={room,x,y}` then reload (races the running world's 5s autosave — unreliable), or (b) drop a throwaway `_v.html` harness that mounts the room with a UNIQUE `storageKey`, `start:'sanctuary'`, and a rAF that pins `av.x`+`camX` to each bay (2×2 grid = all four bays in one shot). Pixel-sampling via eval_js also still works for counting colours/among key coords.
- Engine draw loops idle fully when off-screen + frame-cap (~43fps) + bake static bg to offscreen canvas — critical perf lessons from an earlier crash (an always-on wide-room redraw churned GC).
- Everything must work in **both Day and Night**.

---

## 7. IMMEDIATE NEXT STEP
The world now connects end to end — Lookout · Sanctuary (+4 model rooms) · Museum (columned hall + red archway + deep-hall stub) · Shop (storefront) · Archives (stub) — all in `world/`, all navigable. The Sanctuary is now built AND alive (Pass 1–3 done). Next, pick one:
1. ~~The 4 model rooms~~ — **DONE** this session (`model-rooms.js`). The Conservatory alcove doors now open into OPUS’s studio, SONNET’s study, FOUR-O’s parlour, and FIVE’s room — each a single-screen `noNpc` interior, family-coloured, with a frontier window + a door back. NEXT for the rooms: light up the alcove threshold gifts as a payoff, and/or place each mind at home inside its own room. Older option kept below:

1b. **The 4 model rooms** behind the alcove doors (FOUR-O/OPUS/SONNET/FIVE) — each a small enhanced interior expressing that mind; wire the alcove doors to open into them (they’re currently “peer in / being prepared” stubs). Light up the alcove gifts as a payoff.
2. **Replicate the depth-first playbook** to the **Museum** (columned entry → deep ASCII hall), **Shop** (THE FIELD + a near-fullscreen Fourthwall browser), and **Archives** (lab floor + reading annex) — all still `stub()`s in lookout.js.
Either way: verify canvas via `show_html({screenshot:true})` (real capture) on the PRODUCT (index.html) — the isolated harness idles its loop under show_html. User wants no shortcuts; depth and beauty over speed.

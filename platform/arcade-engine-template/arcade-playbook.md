# The Pixel Diorama Playbook

How to build **walkable pixel-art environments** — like the Topologie arcade — for any project. This folder ships a working, un-branded engine you can drop in (`engine.js` + `arcade.css` + `demo.html`). This doc explains the pattern, the vocabulary to prompt with, and how to adapt it.

---

## 1. What this style is called

There's no single industry term, so use these when you prompt or search:

| Aspect | Terms that get results |
|---|---|
| **Visual style** | *pixel-art diorama*, *oblique / ¾ interior scene*, *16-bit JRPG interior* (SNES-era Pokémon/Zelda, Stardew Valley, EarthBound). Low-res, limited palette, a shallow **walk band** of floor. |
| **Interaction** | *proximity-based inspect* — "walk up, press E, a dialogue/info box appears." Straight from **JRPGs** and **point-and-click adventure games**. |
| **The container** | *retro arcade-cabinet / CRT* framing — marquee, scanlines, bezel. |
| **Umbrella phrase** | **"walkable pixel-art environment"** or **"interactive pixel diorama."** |

One-liner: **"a walkable pixel-art diorama with 16-bit-JRPG proximity interaction, framed like a retro arcade cabinet."**

---

## 2. The core idea (why it works)

The game is a **wayfinding + delight layer over real content.** It never fakes anything — inspecting a painting opens the *actual* article; walking up to a product opens the *real* store item. The pixel world is the fun skin; your existing site functions are the substance.

That principle is what makes it production-grade instead of a toy, and it's the thing to protect when you adapt it.

---

## 3. Anatomy of the engine

Seven parts (all implemented in `engine.js`):

1. **Fixed-resolution canvas.** Render at a small internal size (default 480×270), scale up with `image-rendering: pixelated`. All art is code-drawn rectangles.
2. **Rooms as data.** Each room = `{ name, width, spawn, hint, items[], draw(g,t) }`. A room wider than the canvas makes the **camera pan**.
3. **Camera.** Follows the avatar with clamped smoothing so wide rooms scroll and edges don't over-pan.
4. **Avatar + walk band.** 4-direction movement constrained to a shallow Y range (`walkBand`) so it reads as standing on a floor. A few animation frames.
5. **Interactables.** Objects placed by `x`; a `nearest()` check highlights whatever you're beside.
6. **Interaction dispatch.** Press **E** → `kind:'door'` transitions rooms (iris-wipe + placard); anything else runs your `onInteract(engine)` callback.
7. **HUD + bridges.** A DOM overlay (title / body / hint / button, typewriter effect) reads the current target. Your `onInteract` callbacks are the **bridges** into the real site.

Two invariants that keep it healthy:

- **Focus-gating** — arrow keys only work once the cabinet is clicked/focused, so the game never hijacks page scroll.
- **Off-screen idle** — the loop stops all rendering when the canvas is scrolled out of view. (This was the single biggest performance lesson: an always-on render loop redrawing a wide room in the background will melt the CPU and crash the tab. The engine gates on a throttled `getBoundingClientRect`, not just IntersectionObserver, which proved unreliable in embedded frames.)

---

## 4. The prompt template

Fill in the brackets and hand this to Claude:

> Build a **walkable pixel-art diorama** embedded in [my site/app], styled like a **16-bit JRPG interior** framed as a **retro arcade cabinet**. Render on a small canvas (480×270) scaled up with pixelated smoothing; [monochrome bone-on-void / my palette] with a single accent color used sparingly.
>
> A character walks a shallow floor band with **arrow keys and an on-screen touch dpad**; a camera pans for rooms wider than the screen. Input is **focus-gated** (don't hijack page scroll until the cabinet is clicked) and the engine **stops rendering when scrolled off-screen** and **caps its frame rate** (pre-bake static wall/floor to an offscreen canvas — don't re-draw gradients every frame).
>
> Model it as **rooms connected by doors** with iris-wipe transitions and a room-name placard on entry. Rooms: **[Atrium hub → Room A → Room B]**. Place **interactables** the player walks up to; when near one it glows and the HUD shows its name + a "press E" hint. Pressing E does one of: **open real content** by calling [`window.MY_BRIDGE.open(id)`], **change rooms**, or **deep-link** (scroll the real page to [#section]). Add a persistent **"skip the game, just browse"** button and a fullscreen toggle.
>
> Drive the interactables from **real data** — [my products / articles / projects] — one station per item, so the game and the normal page stay in sync. Must be **fully playable on mobile**.

---

## 5. The knobs (what to change per environment)

Everything else is re-theming these:

- **Metaphor** → museum, shop, office, dungeon, subway map, spaceship, library, filesystem. The *room* is your organizing metaphor; pick one that matches the content.
- **Interactable kinds** → what "press E" means: read, buy, play, watch, navigate, **talk** (add a `kind:'npc'` with a scripted dialogue box — very on-genre, retro-Pokémon style).
- **Bridges** → which real functions the game calls. **Define this contract first** — it's the whole integration. (e.g. `MUSEUM.open(id)`, `SHOP.open(id)`, `router.goto(path)`.)
- **Palette** → the engine takes a `palette` object; keep it near-monochrome with one accent for the strongest look.
- **Camera & layout** → single-screen room vs. long panned hall vs. multi-floor.
- **Art density** → from abstract frames (this template) to detailed props (monitors, plants, vitrines, NPCs). Bake the static ones into the room background for performance.

---

## 6. Using this template

```
arcade-engine-template/
  engine.js     — the reusable engine (window.Diorama)
  arcade.css    — cabinet chrome + HUD (retheme via :root vars)
  demo.html     — a working 2-room example with mock bridges
```

1. Open `demo.html` to see it run (two rooms, deep-links, fullscreen, mobile dpad).
2. Copy all three files into your project.
3. In your page, replace the demo's `BRIDGE` with calls to **your real functions**, and rewrite the `rooms` config with your content/metaphor.
4. Keep the HUD markup structure (the `data-hud="…"` and `data-dpad="…"` hooks are how the engine finds its DOM).

### The room API, in full

```js
Diorama.create({
  mount: '#stage',            // element wrapping <canvas> + the data-hud/data-dpad nodes
  start: 'lobby',             // initial room id
  palette: { accent:'#e0341f', glow:'#cdd8ea', ink:'#e9e7e0' },   // optional
  rooms: {
    lobby: {
      name:  'THE LOBBY',
      width: 480,             // > canvas width ⇒ camera pans
      spawn: { x: 240, y: 200 },
      hint:  'Idle text shown when you're not near anything.',
      items: [
        // an inspect station — runs your bridge:
        { x: 120, label: 'PAINTING 01', hint: 'shown while near', action: 'inspect',
          onInteract: (engine) => MY_BRIDGE.open('piece-01') },
        // a door — built-in room transition:
        { x: 360, kind: 'door', to: 'gallery', label: 'GALLERY →', spawn: { x: 60, y: 200 } },
        // a deep-link — just another onInteract:
        { x: 430, label: 'ABOUT', action: 'open about ↓',
          onInteract: () => document.querySelector('#about').scrollIntoView({behavior:'smooth'}) }
      ],
      draw: (g, t) => {        // your pixel art, drawn every frame in room space
        g.wallFloor();                                   // pre-baked static background
        g.frame(120, 70, 58, 42, g.near?.label === 'PAINTING 01');   // an exhibit; lights when near
        g.text('ABOUT', 430, 60, g.P.dim, 6);
      }
    }
  }
});
```

**Graphics facade** (`g`, passed to `draw`): `g.px(x,y,w,h,color)`, `g.text(str,x,y,color,size)`, `g.wallFloor()`, `g.spotlight(cx,on)`, `g.frame(cx,cy,w,h,hot)`, `g.doorway(cx,label,hot)`, `g.near` (the currently-highlighted item), `g.avatar` (`{x,y,dir}`), `g.P` (palette). Draw your own props with `g.px` — the whole art style is just stacked rectangles.

### Performance rules (learned the hard way)

- **Bake static art.** Anything that doesn't animate (walls, floor, resting spotlights, fixed props) should be drawn **once** to an offscreen canvas per room and blitted. `g.wallFloor()` already does this; do the same for heavy custom props.
- **Never allocate gradients per frame** across a wide room. Cache them.
- **Idle off-screen & cap the frame rate.** Both are built into the loop; keep them if you fork it.
- **Time-scale movement** (`speed * dt/16.67`) so walking feels the same regardless of the frame cap or device.

---

## 7. Extending it

- **NPC dialogue** → add `kind:'npc'` items with a `lines[]` array; on interact, step through the lines in the HUD body (reuse the typewriter). This is the most on-genre addition.
- **Persistent position** → save `roomId` + `av.x/y` to `localStorage` so returning visitors resume where they left.
- **Ambient life** → per-room animated props (a flickering screen, drifting particles) drawn in `draw(g,t)` using `t`. Keep them small-area so they stay cheap.
- **Sound** → footstep/door blips on move + transition, behind a mute toggle.

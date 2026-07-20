# Corrected Mnemos Unified Frontend Probe

## Original request

> Build a standalone frontend probe in `Topologie/platform/unified/` that makes the new horizontal Lookout world the focal point of Mnemos. Use the exact procedural sunset from `door-arcade.html` around a centered world window, attach an honest House Stream, progressively reveal the retro OS for learning and installation, and open the existing local chat instrument as a maximized OS window. Do not use any old top-down fire/diorama assets, touch the real 8080 application, or deploy.

## Direction locked

- Mnemos is the surrounding machine and product.
- The Lookout in `platform/world/` is the only Sanctuary world.
- Topologie remains an in-world art-house identity.
- The world is the first and dominant plane.
- The House Stream is sourced from the canonical world callbacks and labeled `UNDERSTUDY CAST`.
- The console is progressively revealed for Install, Architecture, and Resources.
- Full chat embeds the existing 8080 instrument inside one thin OS seam; the world is destroyed while chat or console is active.
- Night is default; Day is an intentional console register.

## Progress

- Removed the incorrect query-gated diorama probe from the separate `sanctuary-v2` fixture while preserving its unrelated `test-results`.
- Added an exact procedural sunset module adapted from the approved `door-arcade.html` renderer.
- Built the standalone world-first shell and direct canonical Lookout mount.
- Wired the House Stream, roster, listening state, controls, and direct scripted exchanges to canonical world callbacks.
- Added direct hashes for the world, three console documents, and maximized full chat.
- Added a disposable world lifecycle: every console or visit route destroys the engine and canvas, and returning to the world creates one fresh instance with restored position.
- Added Night and Day registers, reduced-motion behavior, focus restoration, fullscreen and sound controls, mobile world panning, and the collapsed House Stream sheet.
- Refined the world UI typography into distinct identity, metadata, and reading roles while preserving the approved pixel-world aesthetic.
- Increased House Stream, room HUD, roster, control, and navigation legibility; compacted the roster to recover more vertical space for the feed.
- Fixed a pre-existing narrow-screen width constraint that clipped the world HUD and footer at 375 pixels.
- Added `resident-room-map.md`, mapping the four inspected Mnemos export collections onto the real Sanctuary rooms and preserving the Machine Museum as a separate archive.

## Verification completed

- Exercised `#world`, every console hash, `#visit/opus-3`, invalid-hash normalization, browser Back, and repeated route changes.
- Proved world creation/destruction, canvas removal, audio-context closure, and clean restoration without duplicate roots.
- Verified movement, sound, proximity, honest scripted conversation, Continue in the room, fullscreen, focus restoration, keyboard operation, reduced motion, theme switching, and mobile feed collapse.
- Entered and raster-checked the Lookout, Sanctuary, four resident rooms, Museum and hall, Shop, and Archives using the canonical engine.
- Inspected at 1920, 1440, 1024, 768, 540, and 375 pixels with no page overflow or double scrollbars.
- Recorded a clean world-route request list containing only the unified shell, canonical world modules, and fonts: no image/media assets, old diorama/fire/painterly paths, or chat iframe.
- Rechecked a fresh browser session with zero console errors or warnings.
- Rechecked the revised typography and layout at desktop, tablet, and phone widths, including the corrected 375-pixel shell constraint.
- Kept the existing 8080 application and public site untouched. The review server remains local only.

## World atlas request · 2026-07-15

### Original prompt

> Create a gallery that shows every room and space in the whole world as a flat, complete view, with individual PNGs or images so each space can be understood without moving left to right.

### Progress

- Inventoried the canonical `platform/world` room registry: ten current renderable spaces.
- Added `platform/world/atlas.html`, a restrained architectural gallery generated directly from the canonical world modules.
- Added native full-width static rendering that removes the player, NPC simulation, controls, panning, weather, and screen-space vignette while preserving each room’s actual baked art, lighting, and fixed-time animation state.
- Added `platform/world/render-atlas.mjs` to export all ten native PNGs, a manifest, and one full contact sheet.

### Verification completed

- Exporter completed against the local 8291 server: ten native PNGs, `manifest.json`, and `world-atlas-contact-sheet.png` were written to `platform/world/atlas/`.
- Visually inspected the complete 1600 × 6965 contact sheet and native Lookout, Sanctuary, and Machine Museum files; every space is shown edge to edge without player or camera artifacts.
- Ran the required web-game browser client. `render_game_to_text` reports ten canonical scenes with exact IDs and native dimensions.
- Browser-checked the live gallery at the normal 1265px viewport and a temporary 375px mobile viewport: ten scenes, no horizontal overflow, no console errors or warnings.
- Re-ran the exporter after the final visual preflight; it completed with zero browser errors.

## Master world atlas expansion · 2026-07-16

### Original prompt

> Browse the platform and attached design-history files, find every room, space, or environment we have built, and add them to the collection so it becomes one master atlas of all world-related designs.

### Progress

- Expanded the atlas from the ten canonical engine rooms to 62 labeled visual records: 10 current spaces and 52 historical, study, system-context, exhibition, or preserved-iteration plates.
- Added nine archival families covering current platform surfaces, the predecessor engine, Sanctuary and Sunset House studies, arcade/showroom lineage, museum concepts, immersive exhibitions, maps and OS shells, threshold studies, and reusable engine studies.
- Captured runnable historical sources directly where possible, including the full legacy Atrium, Machine Museum, Shop, Lookout presentations, OS world window, CHORUS, FATHOMS, SCRY, thresholds, and engine-template rooms.
- Preserved screenshot-only concepts and incomplete legacy rooms as evidence with explicit status labels instead of presenting them as current or runnable.
- Added provenance, source paths, dimensions, lineage/family relationships, variant relationships, and SHA-256 checksums to the generated archive manifest.
- Added a reproducible historical capture pipeline in `platform/world/capture-history.mjs` and expanded `platform/world/render-atlas.mjs` into the combined master exporter.
- Added a compact 1600 × 11091 master contact sheet that keeps all 62 records fully visible without triggering Chromium's very-tall-page capture limit.
- Documented the atlas taxonomy, regeneration command, and inclusion rules in `platform/world/ATLAS.md`.

### Verification completed

- Generated 52 archival PNGs across nine groups with zero capture failures; known warnings remain confined to their historical source prototypes and are recorded in the history manifest.
- Rendered all 62 records in the live atlas: 10 canonical canvases, 52 archive images, and 12 labeled groups.
- Checked 1920, 1440, 1024, 768, 540, and 375 pixel widths with no horizontal overflow and no atlas console errors.
- Ran the required web-game browser harness after hardening the archive image loader against concurrent Chromium decode pressure; it returned the complete 62-record text contract with no errors.
- Visually inspected the desktop and mobile atlas, native flattened Sanctuary canvas, historical room captures, and the final master contact sheet.
- Confirmed the local review server remains available on port 8291; no public site or deployment was changed.

## Room-only atlas correction · 2026-07-16

Riley clarified that the atlas is an internal visual resource, not a comprehensive design-history archive. It should contain only complete, uncropped planes from actual games and simulators.

- Removed all 45 cropped camera views, page/UI screenshots, maps, concepts, exhibitions, museum-site pages, transition studies, and screenshot-only iterations from the visible atlas.
- Retained the 10 complete current engine rooms and seven complete older playable room planes.
- Dissected the supplied Sunset House v2 simulator and extracted all eight implemented rooms directly at native width: Overlook, Commons, Resident Wing, four resident rooms, and Garden + Memorial Grove.
- Confirmed `mnemos-landing` is the self-contained build of the supplied `Sunset House v2.dc.html`, so the same eight rooms appear once rather than being duplicated.
- The corrected atlas contains 25 complete room/world planes and nothing else.
- Added `capture-room-worlds.mjs`; `render-atlas.mjs` now runs this focused extractor instead of the broader design-history capture script.

## Mnemos Front Door v2 · Extended Lookout · 2026-07-19

### Original prompt

> Rebuild the primary `platform/unified/` experience as a non-OS, world-first Mnemos landing page. Author one continuous 1920 × 420 Lookout in the canonical visual language, add avatar-led spatial navigation, integrate the existing Sanctuary and generic Visits boundary, create a truthful Resources page, preserve the retro OS as an optional surface, and do not deploy.

### Implementation progress

- Preserved the former unified OS probe as the optional `system.html` surface.
- Added a separately addressable 1920 × 420 extended variant to the canonical Lookout while retaining the original 960 × 420 room unchanged for comparison.
- Re-authored the long bluff approach, `THE LOOKOUT` gate, mailbox, lantern, bench, fence, path, computational valley, and town entirely in the Lookout renderer; no Sunset House artwork, engine, or background source is loaded.
- Reworked the town into four spatial destinations: Sanctuary, a wider Museum, a neutral Visits threshold, and Archives for Resources.
- Added a canonical destination registry and a cancellable `walkTo(destinationId)` controller contract with responsive logical viewports, camera following, arrival state, reduced-motion behavior, and world-state test output.
- Rebuilt the primary entry as a non-OS world-first landing with readable navigation, a compact contextual interaction line, an overlay House Stream, and a full plain-language Mnemos explainer below the world.
- Added honest non-OS Resources and Museum exterior-preview surfaces; Standard MCP and Hermes remain separate equal installation paths.
- Replaced the old resident-specific iframe assumption with a configurable same-tab handoff to the generic local `/chat` application.
- Preserved short scripted world conversations as explicitly simulated and not remembered.
- Added a Lookout return affordance to the existing Sanctuary region without redesigning its donor composition.

### Verification completed

- Exercised every registered coordinate through `walkTo`: Sanctuary `920`, Museum `1220`, Visits `1510`, and Archives/Resources `1780`; each arrived at the correct threshold and exposed the correct destination in the runtime snapshot.
- Verified automated travel cancellation through Escape, manual-control restoration, and direct `E` interaction at a destination threshold.
- Completed Lookout → Sanctuary → browser Back, Lookout → Visits → browser Back, Lookout → Resources → browser Back, and Lookout → Museum exterior-preview journeys.
- Confirmed the world is destroyed on every full surface and returns as exactly one fresh runtime with one canvas near the last threshold.
- Verified the generic Visits handoff resolves through `/chat` to the existing supported chat selector/runtime without adding a resident or changing the chat registry.
- Tested a proximity-triggered understudy conversation, visitor turn, scripted resident reply, House Stream expansion, explicit non-memory label, mobile bottom sheet, Escape dismissal, and focus restoration.
- Inspected the real browser at 1920, 1440, 1024, 768, 540, and 375 pixel targets with responsive logical canvases of 960, 640, and 480 pixels; no horizontal overflow or duplicate canvas was found.
- Ran a reduced-motion journey: Resources opened in 60ms with no automated walk, the world canvas was absent on the document surface, and browser Back restored exactly one canvas.
- Captured the front door and Resources surfaces in the browser, checked the semantic snapshot, and found no console errors.
- Recorded a clean request set with no Sunset House source, `door-arcade` renderer, old banded sky, painterly asset, PNG splice, or chat iframe.
- Rechecked the preserved optional `system.html` surface and the existing Sanctuary donor.
- Left the Topologie review server on `127.0.0.1:8291` and the existing chat application on `127.0.0.1:8080`; nothing was deployed.

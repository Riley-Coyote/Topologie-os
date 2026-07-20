# Mnemos / Topologie Complete Room Atlas

`platform/world/atlas.html` is a simple visual reference for complete game rooms and world planes.

## What belongs here

- A real room or exterior plane implemented in a playable world/simulator.
- The complete native canvas, widened beyond the playable camera when necessary.
- One image per distinct room definition.

The atlas deliberately excludes camera pans, surrounding website or console UI, page screenshots, maps, blueprints, mood studies, exhibition pages, transition studies, and screenshot-only concepts.

## Regenerating it

With the repository served at `http://127.0.0.1:8291/`:

```sh
node platform/world/render-atlas.mjs
```

This runs `capture-room-worlds.mjs` for the complete older/supplied rooms, renders the ten current rooms directly from `platform/world/`, writes `atlas/manifest.json`, and exports `atlas/master-world-atlas-contact-sheet.png`.

The direct current renders live in `platform/world/atlas/`. Other complete room renders, including all eight Sunset House v2 rooms, live in `platform/world/atlas/rooms/`.

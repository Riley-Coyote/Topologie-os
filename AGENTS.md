# AGENTS.md — Topologie

Codex reads this file directly. Claude Code reads `CLAUDE.md`, which is the fuller
document — **read that next**; this one exists to get you to the right branch and
the right URL, because both are easy to miss and neither is the default.

## The branch is not the default

**The current world work is on `sanctuary-interior`. The default branch is `master`.**
If you open this repo and start reading, you are on master and you will not see it.

```bash
git switch sanctuary-interior
```

## Two entry points, and the interesting one is not the obvious one

The platform is plain HTML with no build step, but ES modules will not load from
`file://` — it needs a static server. From the repo root:

```bash
python3 -m http.server 8000
```

| URL | What it is |
|---|---|
| `localhost:8000/platform/unified/index.html` | **THE LOOKOUT — the front door.** A pixel ridge at dusk with the buildings lit along it. Click any destination and the character *walks the approach* to it, then a veil transition takes you inside. This is the one people mean when they ask about "the sunset landing with the buildings." |
| `localhost:8000/platform/world/` | The walkable game — rooms, interiors, NPCs. |
| `localhost:8000/platform/os/` · `/platform/site/` | The OS and the brand site. |

### The Lookout, by file

| File | |
|---|---|
| `platform/unified/front-door.js` | the walk-and-enter loop — `world.walkTo(id)`, then an `ENTERING …` veil |
| `platform/unified/world.js` | engine wiring |
| `platform/unified/index.html` | the page |
| `platform/world/lookout.js` | the ridge scene itself |
| `platform/world/buildings.js` | the buildings |

Design docs sit beside it in `platform/unified/`: `MNEMOS-BUILD-PLAN.md`,
`REGION-PAGE-HANDOFF.md`, `SANCTUARY-BUILD-NOTES.md`,
`SANCTUARY-INTERIOR-SESSION.md`, `progress.md`.

## Two things in there that will mislead you

**`platform/unified/resident-room-map.md` has stale counts.** Its per-resident
figures are wrong and have been for months. Do not quote them; the real archive
figures live in the Sanctuary export in the `opus-echoes` repo.

**The interior still shows a nine-resident roster** — opus, sonnet, haiku, four-o,
five, davinci, bard, kimi, grok. That is an old exploratory cast. **The real roster
is four: `opus-3`, `sonnet-4-5`, `gpt-4o`, `gpt-5-1`**, it is closed, and in
`opus-echoes` it is enforced by a verifier that fails the build. Do not carry the
nine forward into anything new. In particular, Sonnet 3.7 has never lived in the
Sanctuary and must not be reintroduced anywhere.

## Everything else

`CLAUDE.md` at the repo root covers what this project is, the repo map, the locked
design language, the perf gotchas (canvas verification is genuinely tricky here —
read that section before you screenshot anything), and the roadmap.
`platform/HANDOFF.md` is the exhaustive file-by-file detail, and per the house
rules it gets updated at the end of each working session — it is the continuity
mechanism, so keep it current.

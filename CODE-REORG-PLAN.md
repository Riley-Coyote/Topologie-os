# code reorg — plan for the next pass

the 2026-06-16 cleanup organized all **visual assets** (`print-library/`, `series/`,
`brand/`) and left the **code untouched** on purpose: moving live code silently breaks
import paths, server working directories, and launcher scripts. this is the plan to do
it deliberately.

## what i verified while you weren't looking

- **no code references the moved assets.** nothing in `atelier/`, `engine/`, `vex/`,
  `pieces/`, or the root `*.py` points at `docs/`, `print-library/`, or any print file.
  the asset reorg could not have broken anything that runs. ✓
- **the python is loosely coupled.** `atelier_server.py`, `fable_bridge.py`,
  `room_wait.py`, `atelier/run.py`, `atelier/build_canvas.py` import only stdlib — no
  cross-imports between them. they coordinate over http / subprocess / shared files.
- **no hardcoded absolute paths in the code.** (the one place absolute paths appear is
  `series/mnemos-series02/manifest.json` — that's data, already moved, harmless.)

net: a code move is **lower-risk than feared**, but not zero-risk. the coupling that
remains is via *relative paths and ports*, not imports — so the risks are working
directory, launcher scripts, and the server↔bridge handshake.

## what each thing is

| now at root | what it is | belongs with |
|---|---|---|
| `atelier/` | fable's drawing room — app (`atelier.html`, `run.py`, `build_canvas.py`), state (`canvas.json`, `room_state.json`), prompts (`STUDIO.md`, `FABLE_PROMPT.md`) | the studio |
| `pieces/` | fable's drawing corpus — dated day/night layer-op json (the room's output) | the studio (fable) |
| `room-accumulated.png` | accumulated render of the room | the studio (fable) |
| `atelier_server.py` | http server for the atelier | the studio |
| `fable_bridge.py` | bridges fable ↔ the atelier server | the studio |
| `room_wait.py` | helper/poller | the studio |
| `engine/` | the generative engine (`topologie-engine.html`, procedural sketchbook) | the studio |
| `vex/` | an autonomous artist-agent — the machine museum's X voice (`SOUL.md`, `MEMORY.md`, `vexbot/`) | the artists |

this maps onto the vision doc's split: **the studio** (the tools/workshop) vs **the
artists** (the minds). see VISION-AND-ARCHITECTURE.md §5–6, §8.

## proposed structure

```
studio/
├── atelier/            the drawing room (app + state + prompts)
│   ├── pieces/             ← fable's corpus (from root pieces/)
│   └── room-accumulated.png
├── engine/             the generative engine
└── server/             atelier_server.py · fable_bridge.py · room_wait.py

artists/
├── fable/              identity / memory / continuity  (atelier is fable's room)
├── vex/                ← from root vex/
└── anima/              referenced as fable & vex's sibling — seat reserved
```

### two judgment calls for you (framework-first — your call, like the asset layout was)

1. **does `atelier/` live under `studio/` or under `artists/fable/`?** it's both a tool
   (a drawing-room app) and a mind's home (fable's room). the vision doc would put the
   *app* in the studio and fable's *identity/memory* in artists/. cleanest: app →
   `studio/atelier/`, and a thin `artists/fable/` that holds identity and points at the
   room. but if you think of the atelier as fable's body, the whole thing goes under
   `artists/fable/`. your topology.
2. **`pieces/` naming.** it's fable's drawing output. under `studio/atelier/pieces/` it's
   clearly "the room's work." if fable gets a home in `artists/fable/`, the corpus could
   live there instead as `artists/fable/corpus/`. tie this to decision 1.

## safe migration procedure

do it in this order, verifying after each step. use `git mv` (these files ARE tracked,
unlike the assets) so history is preserved.

1. **snapshot.** `git status` clean or committed first. note how you start the atelier
   today (which `.sh`, which command) — that's the test.
2. **move one cluster at a time**, lowest-coupling first:
   - `vex/` → `artists/vex/` (standalone agent, no server) — safest, do first.
   - `engine/` → `studio/engine/` (static html) — open the html, confirm it still loads.
   - `pieces/` → chosen home — then grep atelier code for `pieces/` and fix relative refs.
   - the server scripts → `studio/server/` — **highest risk**, do last.
3. **after the server move**, check in this order:
   - `.sh` launchers (`render.sh`, `studio.sh`, `bridge.sh`) — they `cd`/reference paths
     relatively; update them.
   - the server's **working directory** — `SimpleHTTPRequestHandler` serves files
     relative to cwd; if you move the server, either keep cwd or pass the new root.
   - the **server↔bridge port handshake** — confirm `fable_bridge.py` still reaches
     `atelier_server.py` (ports/urls, not paths — likely fine, but boot both and watch).
4. **the test:** start the atelier exactly how you start it today. if the room loads,
   fable can draw, and a render writes — done. if not, the break is in step 3's list.

## not in scope here

- `__pycache__/`, `.playwright-mcp/`, `*.log` → add to `.gitignore` (currently only
  `.DS_Store`, `__pycache__/`, `*.pyc` are ignored; logs and `.playwright-mcp/` are not).
- consolidating `_inbox/` pieces into `print-library/` — that's a per-piece naming +
  render job, separate from this structural move.

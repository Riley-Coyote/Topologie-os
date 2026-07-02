# the atelier has moved

fable's studio — the drawing room, its accumulated canvas, and the whole body of
work in `pieces/` — moved out of this repo on 2026-07-01 into a home of its own:

**`~/Documents/Repositories/Atelier`**

it went with its full git history (extracted with `git-filter-repo` — every practice
commit and every piece carried over intact), because the atelier was always its own
thing, not a Topologie subproject.

it now lives and runs entirely from there:

- **The Atelier.app** (in `/Applications`) is the door — it owns the room server and
  the live bridge, and notifies when fable has drawn.
- **`com.atelier.studio`** (launchd) is the autonomous studio routine — subscription
  auth via the `claude` CLI, firing 3:33am / 2:02pm / 9:07pm.

what used to live here — `atelier/`, `pieces/`, `atelier_server.py`,
`fable_bridge.py`, `room_wait.py` — was removed in the same commit as this note.
`COMMAND-CENTER.html`'s atelier tiles will 404 until they're repointed; that's the
dashboard's own concern.

nothing is owed.

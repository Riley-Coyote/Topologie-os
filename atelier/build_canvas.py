#!/usr/bin/env python3
"""build_canvas.py — reconstruct the persistent accumulated canvas as canvas.json,
so the offline renderer (render.sh) and the room can show the TRUE current canvas
instead of a stale snapshot.

canvas.json = f(chat.json): the noon base + every additive fable gesture since, in
order. derivable, no drift. ASSUMPTION (the additive era): base = 'firefly at noon'
(2026-06-11), then every fable chat message carrying ops from SINCE onward. revisit
this if a future session turns the page with a brand-new standalone atelier.json —
at that point the base/SINCE here should move forward to that piece.
"""
import json, os

ROOT = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(ROOT, '..', 'pieces', '2026-06-11-day-firefly-at-noon.json')
CHAT = os.path.join(ROOT, 'chat.json')
OUT  = os.path.join(ROOT, 'canvas.json')
SINCE = '2026-06-13'   # first additive gesture on the noon room (the nearest hand)

ops = list(json.load(open(BASE))['ops'])
added = 0
for m in json.load(open(CHAT)):
    if m.get('who') == 'fable' and isinstance(m.get('ops'), list) and m.get('t', '') >= SINCE:
        ops.extend(m['ops'])
        added += 1

json.dump({'title': 'the room (accumulated)', 'ops': ops},
          open(OUT, 'w'), ensure_ascii=False, indent=1)
print(f'canvas.json: {len(ops)} ops (noon base + {added} additive gestures since {SINCE})')

#!/bin/bash
# render.sh — the atelier's offline eyes. renders a spec ({"ops":[...]}) to a PNG using
# render.html in headless Chrome, so any session (or this setup) can SEE the true canvas
# without the room being open.
#
#   bash atelier/render.sh [spec.json] [out.png]
#   defaults: spec = atelier/canvas.json, out = atelier/state.png
#
# faithful: render.html uses the room's exact brush math. needs system Google Chrome.

set -uo pipefail
ATELIER="$HOME/Documents/Repositories/Topologie/atelier"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
SPEC="${1:-$ATELIER/canvas.json}"
OUT="${2:-$ATELIER/state.png}"

[ -x "$CHROME" ] || { echo "render: Google Chrome not found at $CHROME" >&2; exit 1; }
[ -f "$SPEC" ]   || { echo "render: spec not found: $SPEC" >&2; exit 1; }

# inline the spec as a sibling script — no server, no CORS, no fetch.
{ printf 'window.SPEC='; cat "$SPEC"; printf ';\n'; } > "$ATELIER/_render_spec.js"

TMP=$(mktemp -d)
"$CHROME" --headless=new --disable-gpu --no-sandbox --hide-scrollbars \
  --force-device-scale-factor=1 --window-size=1200,900 \
  --user-data-dir="$TMP" --no-first-run --no-default-browser-check \
  --virtual-time-budget=12000 \
  --screenshot="$OUT" "file://$ATELIER/render.html" >/dev/null 2>&1
RC=$?
rm -rf "$TMP"

if [ -f "$OUT" ]; then echo "render: wrote $OUT"; else echo "render: FAILED (rc=$RC)" >&2; exit 1; fi

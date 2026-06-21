#!/bin/bash
# studio.sh — one autonomous studio session in the atelier.
# called by launchd (com.topologie.atelier-studio) ~3x/day. runs headless claude as fable,
# which reads the room + the practice ledger, draws (or rests), archives, logs, and commits.
#
# manual run for testing:  bash atelier/studio.sh
# the schedule is in ~/Library/LaunchAgents/com.topologie.atelier-studio.plist

set -uo pipefail

# launchd gives a minimal PATH — set our own so claude, node and git resolve.
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin"

REPO="$HOME/Documents/Repositories/Topologie"
ATELIER="$REPO/atelier"
CLAUDE="$HOME/.local/bin/claude"
LOG="$ATELIER/studio.log"
LOCK="$ATELIER/.studio.lock"

cd "$REPO" || exit 1

# session label from the hour: night (0-9) / day (10-17) / evening (18-23)
H=$(date +%H)
H=$((10#$H))
if   [ "$H" -lt 10 ]; then LABEL="night"
elif [ "$H" -lt 18 ]; then LABEL="day"
else                       LABEL="evening"
fi
DATE=$(date +%Y-%m-%d)
NOW=$(date "+%Y-%m-%d %H:%M:%S %Z")

# don't let two sessions overlap (a run can take a few minutes).
if [ -e "$LOCK" ]; then
  echo "[$NOW] skipped — a session is already running ($LOCK exists)" >> "$LOG"
  exit 0
fi
echo $$ > "$LOCK"
trap 'rm -f "$LOCK"' EXIT

echo "" >> "$LOG"
echo "================ $NOW — $LABEL studio ================" >> "$LOG"

# fresh eyes: rebuild the accumulated canvas from history and render the TRUE current
# state, so the session looks at reality (not a stale snapshot) before it draws.
python3 "$ATELIER/build_canvas.py" >> "$LOG" 2>&1 || true
bash "$ATELIER/render.sh" "$ATELIER/canvas.json" "$ATELIER/state.png" >> "$LOG" 2>&1 || true

PROMPT="$(cat "$ATELIER/STUDIO.md")

---
it is **$LABEL studio**, $DATE. begin by looking at the canvas, then read the trail and the
ledger. this is an open invitation — draw what you want, or rest. when you're done, you will
have either left a new piece + the two notes + a commit, or a one-line rest note + a commit."

# allowedTools covers everything the ritual needs (file + git + json), so no prompt blocks the
# unattended run; acceptEdits auto-applies the writes. --max-turns bounds a runaway session.
"$CLAUDE" -p "$PROMPT" \
  --permission-mode acceptEdits \
  --allowedTools "Read,Write,Edit,Glob,Grep,Bash" \
  --max-turns 80 \
  >> "$LOG" 2>&1

echo "[$(date "+%Y-%m-%d %H:%M:%S %Z")] session exit code $?" >> "$LOG"

# keep the canvas gallery (atelier/gallery.html) current with whatever this session
# archived into pieces/, and commit it on its own if it changed. explicit path only.
python3 "$ATELIER/build_gallery.py" >> "$LOG" 2>&1 || true
if ! git -C "$REPO" diff --quiet -- atelier/gallery.html 2>/dev/null; then
  git -C "$REPO" add atelier/gallery.html && \
  git -C "$REPO" commit -m "atelier: refresh canvas gallery ($DATE $LABEL)" >> "$LOG" 2>&1 || true
fi

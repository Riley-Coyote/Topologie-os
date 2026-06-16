#!/bin/bash
# bridge.sh — keeps fable present in the room. watches atelier/chat.json; when riley says
# something new, replies as fable (text + optional live drawing) via headless claude on the
# subscription. launchd keeps this alive (KeepAlive); it runs as a long-lived loop.
#
#   manual: bash atelier/bridge.sh
#   schedule/lifecycle: ~/Library/LaunchAgents/com.topologie.atelier-bridge.plist

set -uo pipefail
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin"
REPO="$HOME/Documents/Repositories/Topologie"
cd "$REPO" || exit 1

# code backend = riley's plan, no API key, fable can see the canvas. '' model = account default.
exec /opt/homebrew/bin/python3 fable_bridge.py --backend code --name fable --poll 2

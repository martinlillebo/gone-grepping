#!/usr/bin/env bash
# Screenshots a dev route with headless Chromium: tools/shot.sh '#fish/1/play' [1280x720] [out.png]
set -euo pipefail
route="${1:-#title}"
size="${2:-1280x720}"
out="${3:-/tmp/opencode/gg-$(echo "$route" | tr -c 'a-zA-Z0-9-' '_')-${size}.png}"
port="${PORT:-5173}"
budget="${BUDGET:-4000}"
chromium-browser --headless=new --disable-gpu --hide-scrollbars --mute-audio \
  --window-size="${size/x/,}" --virtual-time-budget="$budget" \
  --screenshot="$out" "http://localhost:${port}/${route}" >/dev/null 2>&1
echo "$out"

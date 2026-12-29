#!/bin/sh
# Watchtower runs this inside the running container before it swaps in a new release (needs
# WATCHTOWER_LIFECYCLE_HOOKS=true on the watchtower service). Exit code 75 tells it to skip this update
# and try again at its next check, so nobody gets dropped mid-game. If the server doesn't answer, update.
if wget -qO- http://127.0.0.1:${PORT:-8080}/api/busy 2>/dev/null | grep -q busy; then
  echo "Game Night: a game is in progress, update put off"
  exit 75
fi
exit 0

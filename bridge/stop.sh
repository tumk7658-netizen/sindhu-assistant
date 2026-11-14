#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail
PIDFILE="$HOME/.local/state/sindhu-bridge/agent.pid"
if [ ! -f "$PIDFILE" ]; then echo "Sindhu Bridge is not running."; exit 0; fi
PID="$(cat "$PIDFILE")"
if kill -0 "$PID" 2>/dev/null; then kill "$PID"; echo "Stopped Sindhu Bridge (PID $PID)."; else echo "Stale PID file removed."; fi
rm -f "$PIDFILE"

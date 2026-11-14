#!/data/data/com.termux/files/usr/bin/bash
PIDFILE="$HOME/.local/state/sindhu-bridge/agent.pid"
LOG="$HOME/.local/state/sindhu-bridge/agent.log"
if [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null; then
  echo "RUNNING: PID $(cat "$PIDFILE")"
else
  echo "STOPPED"
fi
[ -f "$LOG" ] && { echo "--- Recent log ---"; tail -n 30 "$LOG"; }

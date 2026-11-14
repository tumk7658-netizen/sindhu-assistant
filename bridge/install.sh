#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
REPO="tumk7658-netizen/sindhu-assistant"
CFG_DIR="$HOME/.config/sindhu-bridge"
CFG="$CFG_DIR/config.json"
LOG_DIR="$HOME/.local/state/sindhu-bridge"
mkdir -p "$CFG_DIR" "$LOG_DIR"
chmod 700 "$CFG_DIR" "$LOG_DIR"

command -v python >/dev/null 2>&1 || { echo "Python missing. Run: pkg install python"; exit 1; }
command -v git >/dev/null 2>&1 || { echo "Git missing. Run: pkg install git"; exit 1; }
git -C "$ROOT" rev-parse --is-inside-work-tree >/dev/null
REMOTE="$(git -C "$ROOT" remote get-url origin 2>/dev/null || true)"
case "$REMOTE" in *tumk7658-netizen/sindhu-assistant*|*tumk7658-netizen:sindhu-assistant*) ;; *)
  echo "இந்த folder-ன் origin repository $REPO இல்லை. பாதுகாப்புக்காக நிறுத்தப்பட்டது."
  echo "Detected origin: $REMOTE"
  exit 1;;
esac

if [ -f "$CFG" ]; then
  echo "Existing bridge config found: $CFG"
  printf "Replace it? [y/N] "
  read -r REPLACE
  [ "$REPLACE" = "y" ] || [ "$REPLACE" = "Y" ] || { echo "Cancelled; existing config preserved."; exit 0; }
fi

printf "Fine-grained GitHub token (input hidden): "
stty -echo
IFS= read -r TOKEN
stty echo
printf "\n"
[ -n "$TOKEN" ] || { echo "Token is empty."; exit 1; }

python - "$CFG" "$ROOT" "$REPO" "$TOKEN" <<'PY'
import json, os, sys, urllib.request, urllib.error
path, root, repo, token = sys.argv[1:]
def api(method, url, data=None):
    req=urllib.request.Request(url, data=None if data is None else json.dumps(data).encode(), method=method,
      headers={"Authorization":"Bearer "+token,"Accept":"application/vnd.github+json",
               "X-GitHub-Api-Version":"2022-11-28","User-Agent":"Sindhu-Termux-Bridge-Installer",
               "Content-Type":"application/json"})
    try:
        with urllib.request.urlopen(req, timeout=25) as r:
            return json.loads(r.read().decode()) if r.length != 0 else {}
    except urllib.error.HTTPError as e:
        raise SystemExit("GitHub validation failed: HTTP %s %s"%(e.code,e.read().decode(errors="replace")[:300]))
api("GET","https://api.github.com/repos/"+repo)
for name,color,desc in [
 ("sindhu-bridge:queued","1d76db","Ready for the Termux bridge"),
 ("sindhu-bridge:running","fbca04","Being processed by Termux"),
 ("sindhu-bridge:done","0e8a16","Processed by Termux"),
 ("sindhu-bridge:failed","d93f0b","Bridge job failed")]:
    try: api("POST","https://api.github.com/repos/"+repo+"/labels",{"name":name,"color":color,"description":desc})
    except SystemExit as e:
        if "HTTP 422" not in str(e): raise
cfg={"repo":repo,"project_root":root,"token":token,"poll_seconds":30,
     "backup_dir":"~/.local/share/sindhu-bridge/backups"}
tmp=path+".tmp"
with open(tmp,"w") as f: json.dump(cfg,f)
os.chmod(tmp,0o600); os.replace(tmp,path); os.chmod(path,0o600)
print("GitHub access validated; labels ensured; private config saved.")
PY

PIDFILE="$LOG_DIR/agent.pid"
if [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null; then
  echo "Sindhu Bridge already running (PID $(cat "$PIDFILE"))."
  exit 0
fi
nohup python "$ROOT/bridge/agent.py" --config "$CFG" >>"$LOG_DIR/agent.log" 2>&1 </dev/null &
echo $! > "$PIDFILE"
sleep 2
if kill -0 "$(cat "$PIDFILE")" 2>/dev/null; then
  echo "Sindhu Bridge started. PID: $(cat "$PIDFILE")"
  echo "Log: $LOG_DIR/agent.log"
else
  echo "Agent did not stay running. Check: $LOG_DIR/agent.log"
  exit 1
fi

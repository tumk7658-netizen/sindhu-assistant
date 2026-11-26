#!/data/data/com.termux/files/usr/bin/bash
set -Eeuo pipefail
umask 077

REPO="tumk7658-netizen/sindhu-assistant"
BRANCH="integration/termux-bridge"
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CONFIG_DIR="$HOME/.config/sindhu-bridge"
TOKEN_FILE="$CONFIG_DIR/token"
STATE_FILE="$CONFIG_DIR/last-request-id"
API="https://api.github.com/repos/$REPO/contents"
POLL_SECONDS=20

say(){ printf '[Sindhu Bridge] %s\n' "$*"; }
need(){ command -v "$1" >/dev/null 2>&1 || { say "தேவையான command இல்லை: $1"; exit 1; }; }
need curl
need jq
need git
need base64

mkdir -p "$CONFIG_DIR"
chmod 700 "$CONFIG_DIR"

if [[ ! -s "$TOKEN_FILE" ]]; then
  printf 'GitHub fine-grained token (Contents: Read and write only): '
  read -r -s TOKEN
  printf '\n'
  [[ -n "$TOKEN" ]] || { say "Token வழங்கப்படவில்லை."; exit 1; }
  printf '%s' "$TOKEN" > "$TOKEN_FILE"
  chmod 600 "$TOKEN_FILE"
fi
TOKEN="$(cat "$TOKEN_FILE")"
[[ -n "$TOKEN" ]] || { say "Token காலியாக உள்ளது."; exit 1; }

api_get(){
  curl --silent --show-error --fail \
    -H "Authorization: Bearer $TOKEN" \
    -H "Accept: application/vnd.github+json" \
    -H "X-GitHub-Api-Version: 2022-11-28" "$1"
}

api_put(){
  local path="$1" content="$2" sha="${3:-}" payload
  local encoded
  encoded="$(printf '%s' "$content" | base64 | tr -d '\n')"
  if [[ -n "$sha" ]]; then
    payload="$(jq -n --arg message "Sindhu bridge result" --arg content "$encoded" --arg sha "$sha" --arg branch "$BRANCH" '{message:$message,content:$content,sha:$sha,branch:$branch}')"
  else
    payload="$(jq -n --arg message "Sindhu bridge result" --arg content "$encoded" --arg branch "$BRANCH" '{message:$message,content:$content,branch:$branch}')"
  fi
  curl --silent --show-error --fail -X PUT \
    -H "Authorization: Bearer $TOKEN" \
    -H "Accept: application/vnd.github+json" \
    -H "X-GitHub-Api-Version: 2022-11-28" \
    -H "Content-Type: application/json" \
    --data "$payload" "$API/$path" >/dev/null
}

read_github_file(){
  local path="$1" response
  response="$(api_get "$API/$path?ref=$BRANCH")" || return 1
  printf '%s' "$response" | jq -r '.content' | tr -d '\n' | base64 -d
}

publish_result(){
  local result="$1" existing sha=""
  if existing="$(api_get "$API/bridge/response.json?ref=$BRANCH" 2>/dev/null)"; then
    sha="$(printf '%s' "$existing" | jq -r '.sha // empty')"
  fi
  api_put "bridge/response.json" "$result" "$sha"
}

run_action(){
  local action="$1" output="" code=0
  case "$action" in
    repo_status)
      output="$(git -C "$PROJECT_DIR" status --short --branch 2>&1; printf '\nHEAD: '; git -C "$PROJECT_DIR" rev-parse --short HEAD 2>&1)" || code=$?
      ;;
    pull)
      output="$(git -C "$PROJECT_DIR" fetch origin "$BRANCH" 2>&1 && git -C "$PROJECT_DIR" merge --ff-only FETCH_HEAD 2>&1)" || code=$?
      ;;
    lint)
      output="$(cd "$PROJECT_DIR" && timeout 180 npm run lint 2>&1)" || code=$?
      ;;
    expo_doctor)
      output="$(cd "$PROJECT_DIR" && timeout 180 npx --yes expo-doctor 2>&1)" || code=$?
      ;;
    *)
      output="Blocked: action is not in the fixed allowlist."
      code=126
      ;;
  esac
  printf '%s\n' "$code" > "$CONFIG_DIR/last-exit-code"
  printf '%s' "$output"
}

say "Project: $PROJECT_DIR"
say "Branch: $BRANCH"
say "Polling every $POLL_SECONDS seconds. Stop with Ctrl+C."
while true; do
  if request="$(read_github_file "bridge/request.json" 2>/dev/null)"; then
    id="$(printf '%s' "$request" | jq -r '.id // empty')"
    action="$(printf '%s' "$request" | jq -r '.action // empty')"
    status="$(printf '%s' "$request" | jq -r '.status // empty')"
    last_id="$(cat "$STATE_FILE" 2>/dev/null || true)"
    if [[ -n "$id" && "$id" != "$last_id" && "$status" == "pending" ]]; then
      say "Request received: $id ($action)"
      started="$(date -Iseconds)"
      output="$(run_action "$action")"
      code="$(cat "$CONFIG_DIR/last-exit-code")"
      finished="$(date -Iseconds)"
      result="$(jq -n --arg id "$id" --arg action "$action" --arg started "$started" --arg finished "$finished" --arg output "$output" --argjson exit_code "$code" '{id:$id,action:$action,status:(if $exit_code==0 then "completed" else "failed" end),exit_code:$exit_code,started_at:$started,finished_at:$finished,output:$output}')"
      if publish_result "$result"; then
        printf '%s' "$id" > "$STATE_FILE"
        say "Result uploaded for request $id (exit $code)."
      else
        say "Result upload failed; request will be retried next cycle."
      fi
    fi
  fi
  sleep "$POLL_SECONDS"
done

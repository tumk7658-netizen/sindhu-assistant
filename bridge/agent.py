#!/usr/bin/env python3
"""Sindhu ChatGPT-Termux Bridge. Executes structured, allow-listed jobs only."""
import argparse, json, os, pathlib, shutil, subprocess, sys, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone

API = "https://api.github.com"
QUEUED = "sindhu-bridge:queued"
RUNNING = "sindhu-bridge:running"
DONE = "sindhu-bridge:done"
FAILED = "sindhu-bridge:failed"
MAX_FILE = 1_000_000
SKIP_DIRS = {".git", "node_modules", ".expo", ".gradle", "build", "dist", ".sindhu-bridge-backups"}
DENY_PARTS = {".env", "secrets", "secret", "keystore", "google-services.json", "local.properties", "gradle.properties", "credentials"}
ALLOWED_SUFFIXES = {".kt", ".kts", ".java", ".tsx", ".ts", ".jsx", ".js", ".json", ".xml", ".gradle", ".properties", ".md", ".py", ".sh", ".yml", ".yaml", ".toml"}

class BridgeError(Exception): pass

class Bridge:
    def __init__(self, cfg):
        self.cfg = cfg
        self.root = pathlib.Path(cfg["project_root"]).expanduser().resolve()
        self.repo = cfg["repo"]
        self.token = cfg["token"]
        self.backups = pathlib.Path(cfg.get("backup_dir", "~/.local/share/sindhu-bridge/backups")).expanduser()
        self.backups.mkdir(parents=True, exist_ok=True)

    def api(self, method, path, data=None):
        body = None if data is None else json.dumps(data).encode()
        req = urllib.request.Request(API + path, data=body, method=method, headers={
            "Authorization": "Bearer " + self.token,
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "Sindhu-Termux-Bridge/1.0",
            "Content-Type": "application/json"
        })
        # Retry only idempotent reads/label updates. Never blindly retry POST
        # comment creation because a lost response could create duplicate comments.
        retryable = method.upper() in ("GET", "PUT")
        for attempt in range(4):
            try:
                with urllib.request.urlopen(req, timeout=25) as res:
                    raw = res.read()
                    return json.loads(raw.decode()) if raw else {}
            except urllib.error.HTTPError as e:
                if retryable and (e.code == 429 or 500 <= e.code <= 599) and attempt < 3:
                    retry_after = e.headers.get("Retry-After")
                    try:
                        delay = min(30, max(1, int(retry_after))) if retry_after else min(8, 2 ** attempt)
                    except ValueError:
                        delay = min(8, 2 ** attempt)
                    time.sleep(delay)
                    continue
                detail = e.read().decode(errors="replace")[:500]
                raise BridgeError(f"GitHub API {e.code}: {detail}")
            except (urllib.error.URLError, TimeoutError, OSError) as e:
                if retryable and attempt < 3:
                    time.sleep(min(8, 2 ** attempt))
                    continue
                raise BridgeError(f"GitHub connection failed: {e}")
            except Exception as e:
                raise BridgeError(f"GitHub request failed: {e}")
        raise BridgeError("GitHub request failed after retry limit")

    def safe_path(self, value):
        if not isinstance(value, str) or not value or "\x00" in value:
            raise BridgeError("Invalid path")
        p = pathlib.PurePosixPath(value)
        if p.is_absolute() or any(x in ("", ".", "..") for x in p.parts):
            raise BridgeError("Path must be a clean relative project path")
        low = [x.lower() for x in p.parts]
        if any(x in DENY_PARTS or x.startswith(".env") for x in low):
            raise BridgeError("Protected credential/config path is blocked")
        if any(x in SKIP_DIRS for x in p.parts):
            raise BridgeError("Generated/vendor directory is blocked")
        if p.suffix.lower() not in ALLOWED_SUFFIXES:
            raise BridgeError("File extension is not allowed")
        target = (self.root / pathlib.Path(*p.parts)).resolve()
        if self.root not in target.parents:
            raise BridgeError("Path escapes project root")
        return target, p.as_posix()

    def git(self, *args):
        return subprocess.run(["git", *args], cwd=str(self.root), text=True,
                              stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                              timeout=30, check=False).stdout[-16000:]

    def ensure_work_branch(self):
        current = self.git("branch", "--show-current").strip()
        if current in ("main", "master"):
            name = "sindhu-bridge/local-work-" + datetime.now().strftime("%Y%m%d")
            existing = self.git("branch", "--list", name).strip()
            if existing:
                name += "-" + str(int(time.time()))
            out = self.git("checkout", "-b", name)
            if "fatal:" in out.lower():
                raise BridgeError("Could not create safe work branch: " + out)
            return "Created local work branch " + name + "\n" + out
        if not current:
            raise BridgeError("Detached HEAD: refusing file changes")
        return "Using existing local branch " + current

    def backup(self, target, rel):
        if not target.is_file():
            return "No prior file; backup not needed"
        stamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
        dest = self.backups / stamp / pathlib.Path(rel)
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(target, dest)
        return "Backup: " + str(dest)

    def execute(self, job):
        if not isinstance(job, dict) or job.get("schema_version") != 1:
            raise BridgeError("Job must be JSON with schema_version: 1")
        action = job.get("action")
        if action == "ping":
            return {"ok": True, "message": "Sindhu Termux Bridge is online", "project": str(self.root)}
        if action == "git_status":
            return {"ok": True, "output": self.git("status", "--short", "--branch")}
        if action == "git_diff":
            return {"ok": True, "output": self.git("diff", "--",)[:16000]}
        if action == "list_files":
            found = []
            for base, dirs, files in os.walk(self.root):
                dirs[:] = [d for d in dirs if d not in SKIP_DIRS and not d.startswith(".")]
                for fn in files:
                    rel = pathlib.Path(base, fn).relative_to(self.root).as_posix()
                    try:
                        self.safe_path(rel)
                        found.append(rel)
                    except BridgeError:
                        continue
                    if len(found) >= 500: break
                if len(found) >= 500: break
            return {"ok": True, "files": found}
        if action in ("read_file", "backup_file", "write_file"):
            target, rel = self.safe_path(job.get("path"))
            if action == "read_file":
                if not target.is_file(): raise BridgeError("File not found")
                if target.stat().st_size > MAX_FILE: raise BridgeError("File exceeds 1 MB read limit")
                return {"ok": True, "path": rel, "content": target.read_text(encoding="utf-8", errors="replace")}
            if action == "backup_file":
                if not target.is_file(): raise BridgeError("File not found")
                return {"ok": True, "path": rel, "backup": self.backup(target, rel)}
            content = job.get("content")
            if not isinstance(content, str) or len(content.encode("utf-8")) > MAX_FILE:
                raise BridgeError("write_file content must be text no larger than 1 MB")
            branch_note = self.ensure_work_branch()
            backup_note = self.backup(target, rel)
            target.parent.mkdir(parents=True, exist_ok=True)
            temp = target.with_name(target.name + ".sindhu-bridge.tmp")
            temp.write_text(content, encoding="utf-8")
            os.replace(temp, target)
            return {"ok": True, "path": rel, "branch": branch_note, "backup": backup_note,
                    "message": "File written locally; NOT committed or pushed"}
        raise BridgeError("Unsupported action. Allowed: ping, git_status, git_diff, list_files, read_file, backup_file, write_file")

    def labels(self, number, status):
        current = self.api("GET", f"/repos/{self.repo}/issues/{number}/labels")
        names = [x["name"] for x in current if x.get("name") not in (QUEUED, RUNNING, DONE, FAILED)]
        names.append(status)
        self.api("PUT", f"/repos/{self.repo}/issues/{number}/labels", {"labels": names})

    def comment(self, number, result):
        body = "<!-- sindhu-bridge:result -->\n**Sindhu Bridge result**\n\n\x60\x60\x60json\n" + json.dumps(result, ensure_ascii=False, indent=2)[:50000] + "\n\x60\x60\x60"
        self.api("POST", f"/repos/{self.repo}/issues/{number}/comments", {"body": body})


    def poll_normal_comments(self):
        """Acknowledge ordinary comments by the repository owner; never interpret comment text as a job."""
        owner = self.repo.split("/", 1)[0].lower()
        state_path = pathlib.Path("~/.local/state/sindhu-bridge/seen-comments.json").expanduser()
        state_path.parent.mkdir(parents=True, exist_ok=True)
        try:
            seen = set(json.loads(state_path.read_text(encoding="utf-8")))
        except (FileNotFoundError, json.JSONDecodeError, TypeError):
            seen = set()

        page = 1
        while True:
            issues = self.api("GET", f"/repos/{self.repo}/issues?state=open&per_page=100&page={page}")
            if not isinstance(issues, list) or not issues:
                break
            for issue in issues:
                if "pull_request" in issue:
                    continue
                number = issue["number"]
                cpage = 1
                while True:
                    comments = self.api("GET", f"/repos/{self.repo}/issues/{number}/comments?per_page=100&page={cpage}")
                    if not isinstance(comments, list) or not comments:
                        break
                    for item in comments:
                        cid = str(item.get("id", ""))
                        body = item.get("body") or ""
                        author = (item.get("user") or {}).get("login", "").lower()
                        if not cid or cid in seen or author != owner:
                            continue
                        if "<!-- sindhu-bridge:result -->" in body or "<!-- sindhu-bridge:ack:" in body:
                            continue
                        # The body is deliberately treated as plain text. It is NEVER parsed or executed.
                        ack = f"RECEIVED\\n\\n<!-- sindhu-bridge:ack:{cid} -->"
                        self.api("POST", f"/repos/{self.repo}/issues/{number}/comments", {"body": ack})
                        seen.add(cid)
                        tmp = state_path.with_suffix(".tmp")
                        tmp.write_text(json.dumps(sorted(seen)), encoding="utf-8")
                        os.chmod(tmp, 0o600)
                        os.replace(tmp, state_path)
                        print(f"[{number}] acknowledged ordinary comment {cid}", flush=True)
                    if len(comments) < 100:
                        break
                    cpage += 1
            if len(issues) < 100:
                break
            page += 1

    def poll_once(self):
        issues = self.api("GET", f"/repos/{self.repo}/issues?state=open&labels={urllib.parse.quote(QUEUED)}&per_page=50")
        for issue in issues:
            if "pull_request" in issue: continue
            number = issue["number"]
            try:
                self.labels(number, RUNNING)
                job = json.loads(issue.get("body") or "")
                result = self.execute(job)
                self.comment(number, result)
                self.labels(number, DONE)
                print(f"[{number}] completed: {job.get('action')}", flush=True)
            except Exception as e:
                try:
                    self.comment(number, {"ok": False, "error": str(e)})
                    self.labels(number, FAILED)
                except Exception as nested:
                    print(f"[{number}] reporting failed: {nested}", flush=True)
                print(f"[{number}] failed: {e}", flush=True)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", required=True)
    args = ap.parse_args()
    cfg = json.loads(pathlib.Path(args.config).expanduser().read_text())
    if not cfg.get("token") or not cfg.get("repo") or not cfg.get("project_root"):
        raise SystemExit("Bridge config is incomplete")
    bridge = Bridge(cfg)
    print("Sindhu Bridge started for " + cfg["repo"] + "; polling every " + str(cfg.get("poll_seconds", 30)) + "s", flush=True)
    while True:
        try:
            bridge.poll_once()
            # Ordinary owner comments are intentionally not polled here.
            # The bridge prioritizes structured queued jobs to reduce API traffic.
        except Exception as e: print("Poll error: " + str(e), flush=True)
        time.sleep(max(15, min(300, int(cfg.get("poll_seconds", 30)))))

if __name__ == "__main__":
    main()

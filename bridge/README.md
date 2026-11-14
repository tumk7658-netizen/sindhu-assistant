# Sindhu ChatGPT–Termux Bridge

This is a polling bridge: ChatGPT creates a structured GitHub Issue job; the Termux agent polls the repository, runs only the documented allow-listed actions, and posts the result as an issue comment.

## Security model
- No arbitrary shell/terminal command execution.
- No remote `bash -c`, `eval`, dynamic Python, package installation, build, APK signing, or deployment action.
- File reads/writes are restricted to approved text extensions inside the project. Credential, signing, local config, hidden, vendor, and build paths are blocked.
- Every overwrite is backed up outside the repository under `~/.local/share/sindhu-bridge/backups`.
- Writes are made on a local non-main branch when the checked-out branch is main/master. They are not committed or pushed automatically.
- Jobs are marked running/done/failed through GitHub labels. A crashed running job must be manually re-queued.
- Use a fine-grained GitHub token scoped only to this repository with Issues: Read and write, Contents: Read and write. The token stays in a mode-600 local config file and is never posted to GitHub.

## Install
From the existing Termux clone at `~/sindhu-assistant`:
```sh
bash bridge/install.sh
```
The installer asks for a fine-grained token without echoing it, validates access, creates queue/status labels, writes a private config, and starts the polling process.

## Send a job
Create a GitHub Issue in this repository, apply label `sindhu-bridge:queued`, and make the entire issue body valid JSON. Examples:

```json
{"schema_version":1,"action":"ping"}
{"schema_version":1,"action":"git_status"}
{"schema_version":1,"action":"list_files"}
{"schema_version":1,"action":"read_file","path":"src/app/index.tsx"}
{"schema_version":1,"action":"write_file","path":"src/app/index.tsx","content":"// complete replacement text"}\n{"schema_version":1,"action":"batch_write_files","files":[{"path":"src/app/a.ts","content":"// complete file A"},{"path":"src/app/b.ts","content":"// complete file B"}]}
```

Supported actions: `ping`, `git_status`, `git_diff`, `list_files`, `read_file`, `backup_file`, `write_file`, `batch_write_files`.\n\n`batch_write_files` accepts 1–20 `{path, content}` entries in one job (maximum 1 MB per file and 5 MB total). It validates every path before writing, rejects duplicate paths and symbolic links, backs up overwritten files outside the repository, stages the complete batch, and attempts rollback if a replacement fails. Writes remain local and are not committed or pushed automatically.

The result is posted as a GitHub Issue comment. Re-queue only after reviewing the previous result. Do not put passwords, API keys, signing credentials, or personal secrets in issue bodies.

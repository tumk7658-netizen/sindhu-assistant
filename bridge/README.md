# Sindhu Termux Bridge (restricted command relay)

This bridge lets ChatGPT queue a small, fixed set of repository tasks through this private GitHub repository. Termux polls the request file and uploads the result. It does **not** execute arbitrary shell text.

## Current allowlist

- `repo_status` — Git status and current commit.
- `pull` — fetch and fast-forward the local checkout from `integration/termux-bridge`.
- `lint` — run the repository's existing `npm run lint`.
- `expo_doctor` — run `npx --yes expo-doctor`.

Unknown actions fail closed. No APK build, package installation, deletion, arbitrary script, or billing action is enabled.

## One-time setup on the Android phone

1. Install Termux from a trusted source and ensure the local checkout exists at `~/sindhu-assistant`.
2. Install missing prerequisites with Termux's package manager: `git`, `curl`, `jq`, and `coreutils`.
3. Create a **fine-grained GitHub personal access token** restricted to this private repository with **Contents: Read and write** only. Do not paste the token into ChatGPT or commit it to the repository.
4. Check out this branch and run `bash scripts/termux-bridge.sh`. On first run, paste the token into the hidden prompt. It is saved under `~/.config/sindhu-bridge/token` with owner-only permissions.
5. Keep the Termux process running. Android may stop background processes; battery optimization and Termux session settings affect reliability.

## Protocol

ChatGPT writes `bridge/request.json` with a unique `id`, an allowlisted `action`, and `status: pending`. Termux executes that action once and writes `bridge/response.json`. ChatGPT reads the response before issuing another request.

Never store the token in repository files, logs, issue comments, or chat. Revoke it in GitHub settings if the phone is lost or the bridge is no longer needed.

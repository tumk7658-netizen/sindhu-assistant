# XASI Voice-First AI Architecture

## Product contract

XASI is voice-first: target approximately 90% spoken interaction and 10% text. Text is a fallback and accessibility surface, not the primary workflow. The assistant must speak responses by default, support barge-in, and preserve an offline path.

## Provider and model decisions

| Responsibility | Selected component | Runtime |
|---|---|---|
| Primary live conversation | Google Gemini Live API, model configured by `GEMINI_LIVE_MODEL` (default `gemini-3.8-live`) | Cloud, free tier where available |
| Reasoning/text fallback | Groq OpenAI-compatible Chat Completions, `openai/gpt-oss-120b` | Cloud, free tier subject to account quota |
| Tamil + English speech recognition | Udgam Labs Shruti Tamil, `shruti-tamil.cact` | On-device, offline |
| Tamil speech synthesis | Oomni Mithi v1 Edge; benchmark Charvi/Ahana/Vaidehi/Malini/Jahnavi | On-device, offline |
| Existing voice path | Existing Dolphin/native voice and Android speech path | Preserve until replacements pass device tests |

Shruti Tamil is a 29.7 MB Apache-2.0 model for Tamil/English code-switching. Its model card documents limitations with noise, numbers, rare names and strong accents; do not treat it as infallible. Mithi v1 Edge is approximately 39 MB weights / 46 MB with tokenizer, Apache-2.0, with five female voices. Benchmark all five on the target Infinix Android device before choosing a default.

## Live API security

- Android must never contain the permanent `GEMINI_API_KEY`.
- Backend `POST /api/sindhu/live-token` requires a valid XASI bearer session.
- Backend issues a one-use ephemeral token constrained to the selected Live model and audio output.
- Token lifetime is deliberately short. Never log or persist the token.
- Live API sessions and free quotas have provider limits. The client must reconnect/resume safely and may not promise an uninterrupted four-hour cloud session.
- Free-tier Gemini data handling differs from paid tier; obtain user consent before sending private audio or files to it.

## Routing policy

1. Use Gemini Live for real-time spoken dialogue when configured and quota is available.
2. On Gemini quota/service failure, switch to Groq reasoning. Use on-device Mithi for spoken output.
3. If network is unavailable or cloud quotas are exhausted, use Shruti + local deterministic commands and any validated local model.
4. Do not claim general offline reasoning until a local LLM is integrated and benchmarked.
5. Never invoke paid providers automatically. If all free paths are exhausted, explain by voice and wait.
6. Do not send raw audio/video or personal files to another provider without an explicit user-visible consent policy.

## Integration status

- [x] Backend config for Gemini Live model/key.
- [x] Authenticated, one-use ephemeral-token endpoint.
- [x] Server-side key handling; no permanent key in Android.
- [x] Token endpoint rate limit and smoke-test assertion for unauthenticated rejection.
- [x] Groq text fallback foundation from the existing free-first AI branch.
- [ ] Add Gemini Live WebSocket/audio streaming client to the Android native voice layer.
- [ ] Integrate Shruti Tamil Cactus runtime and download model as a release asset (do not commit model binaries to Git).
- [ ] Integrate Mithi v1 Edge runtime and benchmark all female voices on-device.
- [ ] Implement provider health/quota circuit breaker and persisted usage counters.
- [ ] Run Tamil mixed-language, interruption, noise, battery, thermal and four-hour soak tests.
- [ ] Build and install APK; verify real device end-to-end.

## Acceptance criteria

- Cold-start voice interaction works without typing.
- Tamil-only and Tamil-English mixed speech are understood with a user correction path.
- User can interrupt speech and the assistant stops promptly.
- Voice replies begin quickly; partial output is streamed where supported.
- Gemini quota exhaustion switches to Groq/local paths without duplicate actions.
- Offline commands and speech output remain available.
- No paid call occurs without explicit approval.
- Four-hour test records cloud session reconnects, quota events, battery, thermal state and memory; do not promise four hours of continuous cloud Live unless measured.

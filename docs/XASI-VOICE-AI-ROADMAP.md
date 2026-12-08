# XASI Voice AI Roadmap

Status: implementation branch created; local code integration is in progress. Production provider credentials, deployments, and real-device voice tests are still pending.
Last updated: 2026-12-08

## Product target

Build XASI as a friendly, energetic female-voiced Tamil/Tanglish personal assistant. It must understand natural Tamil, English and code-mixed speech; reason over multi-step requests; use connected tools only within granted permissions; and report only actions that were actually verified.

## Architecture

```text
Android microphone
   |
   v
Voice activity detection + audio capture
   |
   +--> On-device Tamil/English STT (Shruti Tamil candidate)
   |       |
   |       v
   |   transcript + language/confidence
   |
   v
XASI API / authenticated conversation
   |
   +--> Conversation context + user preferences
   |
   +--> LLM provider adapter (free-tier model; model ID verified at setup)
   |       |
   |       +--> reasoning / planning
   |       +--> structured tool requests
   |
   +--> Permission and confirmation gate
   |       |
   |       +--> GitHub / Railway / Android / other connected tools
   |       +--> execution result verification
   |
   v
Tamil/Tanglish response composer
   |
   v
TTS provider adapter (Mithi v2 Flash candidate)
   |
   v
Female voice output (Ahana / Charvi / Vaidehi test set)
   |
   v
Android speaker
```

## Selected candidates

### Speech-to-text
- Primary candidate: Shruti Tamil, on-device, offline, approximately 29.7 MB model.
- It is designed for Tamil + English mixed speech and keeps English words in Latin script.
- Test both its native Cactus engine and Android-compatible ONNX/sherpa-onnx packaging before choosing the runtime. The published report notes that the ONNX Tamil build has measurable misses versus the native engine; do not assume both builds are equivalent.
- Fallback: a configurable hosted STT adapter, only when the user has enabled online voice and a provider is configured.

### Text-to-speech
- Primary candidate: Mithi v2 Flash, Apache-2.0, Tamil and English, 5 female voices.
- Female voice audition set: Ahana, Charvi, Vaidehi, Malini, Jahnavi. The app diagnostics now provides the same Tamil/Tanglish audition phrase for all five; select one only after listening.
- Expressiveness is a known limitation: the model card says intonation/emotion can be flatter than natural speech. Do not promise human-level emotion. If it fails the voice test, keep TTS behind an adapter and evaluate a second permissively licensed model.
- The model is about 199 MB and CPU inference may be slow on phones. A separate optional CPU FastAPI service is scaffolded under `voice-tts/`; it downloads the model at image build and requires a shared secret. Do not deploy it to a paid Railway plan without cost approval. The Android app has an authenticated audio player path for the backend proxy. The five voice samples still need to be listened to on-device; no winning voice is selected automatically.

### Reasoning model
- Candidate: NVIDIA Nemotron through an OpenAI-compatible provider adapter, accessed through a free endpoint where available.
- Do not hard-code an unverified model ID. Check the live provider catalogue, context length, tool/function calling support, Tamil quality, free quota, retention terms and rate limits before activation.
- Keep provider, base URL and model configurable via environment variables. No Gemini or ChatGPT model is part of this design.
- Free endpoints may have daily limits, throttling, changing availability and no production SLA. XASI must display a clear fallback state when the quota is exhausted.

## Existing backend integration points

The current backend already contains authenticated:
- `POST /api/ai/chat` (confirm the router mount path before client integration): OpenAI-compatible chat-completions request using `AI_BASE_URL`, `AI_API_KEY`, and `AI_MODEL`.
- `POST /api/ai/transcribe` (confirm the router mount path): hosted OpenAI-compatible audio transcription using `AI_BASE_URL`, `AI_API_KEY`, and `AI_STT_MODEL`.

Current gaps to close:
1. The chat system prompt is generic; it needs XASI personality, Tamil/Tanglish language policy, tool schemas and safety rules.
2. No verified TTS endpoint or Android playback pipeline is present in the inspected AI router.
3. The current transcription route is hosted-provider based; on-device Shruti integration is a separate Android native module and should not send raw audio to the backend by default.
4. Tool execution, permission scopes, confirmation UX, audit records and result verification need explicit design and tests.
5. AI provider credentials must be stored only as Railway secrets, never committed to Git or embedded in the APK.

## Personality and language policy

- Voice: female; lively, upbeat, warm and friendly; never shrill or artificially overexcited.
- Default speech: natural spoken Tamil with English technical terms and familiar English phrases mixed in when appropriate.
- Understand Tamil script, Tanglish typed text, Tamil speech, English speech and Tamil-English code-switching.
- Match the user's language mix instead of forcing pure Tamil or pure English.
- Keep answers concise by default; expand when asked.
- Speak numbers, dates, URLs and names carefully; allow spelling/read-back for uncertain values.
- Do not claim a task was completed until the relevant tool returns success and the resulting state is checked.

## Permission and action policy

- Read-only actions may run within explicitly granted connection scopes.
- External side effects (publishing, sending, deleting, spending, changing production settings, account/security changes) require clear user confirmation immediately before execution.
- Never bypass authentication, access controls, app permissions or platform safety controls.
- If a tool is unavailable, say so and provide the next safe step rather than pretending to act.
- Keep a minimal audit trail: requested action, permission decision, tool result and verification status. Do not log secrets or raw private audio.

## Delivery phases and acceptance gates

1. **Baseline audit** — inspect Android audio capture/playback, native modules, API route mounting, auth and current CI. No Termux command loop.
2. **Voice test harness** — create a fixed set of at least 30 Tamil, Tanglish and English utterances, including names, numbers, background noise and code-switching. Score transcription manually and record errors.
3. **STT prototype** — opt-in Shruti Tamil is now wired through the existing sherpa-onnx AAR, downloading its ~54 MB model files only after an explicit user action; Dolphin remains a rollback option. Verify compile, offline operation, cold-start time, memory and transcript quality.
4. **TTS audition** — generate the same scripts with all five female voices through the optional Mithi service; compare pronunciation, naturalness, energetic tone and latency on the target device. Select only after listening.
5. **LLM adapter** — add the OpenRouter key securely, run Tamil/Tanglish test prompts against Nemotron, verify tool-calling behavior and quota handling. No paid fallback.
6. **Agent tools** — add typed allow-listed tools, permission scopes, confirmation screens, timeouts, retries and post-action verification.
7. **Android integration** — connect push-to-talk first, then optional wake/listening mode only after battery, privacy and false-trigger testing.
8. **Release gate** — CI, backend health, authentication, offline STT, TTS playback, Tamil/Tanglish tests, permissions and Android device tests must pass before release.

## Acceptance criteria

- Tamil, Tanglish and English test utterances are evaluated separately and in mixed speech.
- Female voice is selected by listening test, not by model-card claims alone.
- First response latency, TTS time-to-first-audio, peak RAM, CPU use, battery impact and APK/download size are measured on the target Android device.
- Offline mode clearly identifies which capabilities remain available.
- Online model quota exhaustion never silently switches to a paid model.
- Every side-effecting tool requires confirmation and every claimed completion has a verifiable result.
- No secret, access token or raw user audio is written to source control or ordinary logs.

## Cost and privacy constraints

- Default to open-weight, permissively licensed models and local inference where device performance allows.
- Free hosted inference is best-effort, not unlimited or guaranteed. No paid fallback may be enabled without explicit user approval.
- Do not upload microphone audio unless the user has enabled an online voice provider and the app clearly indicates that audio will leave the device.
- Download large model assets separately with checksums; avoid bloating the APK and avoid duplicate model copies.

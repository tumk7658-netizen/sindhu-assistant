# XASI on-device model integration gate

Status: design and integration requirements only; no local general-purpose LLM is bundled or activated.

## Existing paths to preserve

- Android native Sindhu Voice / Dolphin ASR module.
- Current Expo recording and speech output path.
- Existing authenticated backend chat route.
- Existing local command routing and permission checks.

Do not replace the current native voice module or remove Dolphin assets as part of the free-cloud AI integration.

## Shruti Tamil STT

Before integration, verify the exact upstream repository, license, model checksum, Android runtime, input sample format, Tamil/Tanglish support and output contract. Build an adapter behind a feature flag. Run a fixed Tamil/Tanglish/English speech corpus on the actual Infinix X6870 and compare with the current Dolphin path. Record word error rate, cold-start time, real-time factor, peak RAM, CPU and battery use. Keep online transcription opt-in and use it only when local STT is unavailable or the user explicitly chooses it.

## Mithi TTS

Keep speech output behind a TTS provider interface. Evaluate Mithi Edge/Tiny model assets and supported inference runtime before adding dependencies. Compare the same Tamil/Tanglish phrases across candidate female voices. Measure pronunciation, naturalness, first-audio latency, memory, battery and download size. Do not download a 199 MB model into the APK or claim that Mithi is active until playback is verified on the target phone. Retain the current system TTS as a safe fallback.

## Local general-purpose LLM

No model is selected yet. Do not assume a large 20B/120B cloud model can run on this phone. Benchmark candidate quantized models against actual device RAM, free storage, sustained CPU/GPU/NPU performance, thermal throttling and Tamil quality. Prefer a separately downloaded, checksum-verified model asset rather than increasing APK size. A local runtime must support cancellation, app backgrounding, memory-pressure handling and clear offline status.

## Release gate

- Feature flag disabled by default until a physical-device test passes.
- No model or binary assets committed to Git LFS without explicit storage approval.
- No paid provider fallback.
- No microphone audio uploaded without clear user choice.
- Do not report Shruti, Mithi or local LLM as integrated until an end-to-end Android test passes.

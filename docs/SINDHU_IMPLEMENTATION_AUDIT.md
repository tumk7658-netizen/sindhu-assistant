# Sindhu implementation audit — source inventory

Audit scope: default branch `master`, repository tree and source files inspected on 2026-12-20. This is a source inventory, not a claim of runtime completion.

## Verified implementation surfaces

| Module | Existing source | Runtime completion still requires |
|---|---|---|
| Voice Intelligence | `hooks/use-sindhu-assistant.ts`, `src/services/sindhu-voice.ts`, `android/.../voice/SindhuVoiceModule.kt`, `SindhuVoiceService.kt`, `SindhuDolphinAsr.kt`, `server/_core/voiceTranscription.ts`, `lib/sindhu/chapter18/voice-intelligence-service.ts` | Validate native ASR engine initialization and transcript events on target Android; validate transcript→chat→TTS round trip; choose and verify natural Tamil female TTS provider. |
| Smart Memory | `lib/sindhu/notes-storage.ts`, `server/_core/sindhu.ts`, `server/_core/sindhu-schemas.ts` | Verify durable memory CRUD, user controls, retrieval injection and tests. |
| Personal Manager | `lib/sindhu/chapter19/task-planning-engine.ts`, `lib/sindhu/chapter19/task-execution-controller.ts`, `lib/sindhu/chapter19/proactive-assistance-service.ts`, `server/_core/notification.ts` | Verify persisted tasks, scheduling, Android notification delivery and time-zone tests. |
| Vision Intelligence | `server/_core/imageGeneration.ts`, `server/_core/storageProxy.ts` | Verify user-selected image intake/vision analysis path; image generation alone is not image understanding. |
| Creative Studio | `server/_core/imageGeneration.ts`, `lib/sindhu/chapter20/painting-intelligence-service.ts` | Verify image/audio/video generation providers, outputs, errors and UI. |
| Research Intelligence | `server/_core/dataApi.ts`, `lib/_core/api.ts` | Verify web search provider, source citations, freshness and user-visible results. |
| Document Intelligence | `server/_core/storageProxy.ts`, `lib/sindhu/notes-storage.ts` | Verify Android picker, PDF/text extraction, OCR, document Q&A and large-file handling. |
| Emergency Assistant | `lib/sindhu/emergency-protocol.ts`, `lib/sindhu/emergency-fallback-service.ts`, `lib/sindhu/safety-protocol-service.ts` | Verify contact configuration, explicit confirmation, real device actions and safety tests. |
| Device Control | `lib/sindhu/device-action-service.ts`, `lib/sindhu/android-bridge.ts`, `android/.../nativebridge/SindhuDeviceModule.kt` | Verify each allow-listed Android action, permission denial handling and device tests. |
| Unified Assistant | `hooks/use-sindhu-assistant.ts`, `hooks/use-sindhu-protocol-runtime.ts`, `lib/sindhu/action-dispatcher.ts`, `server/routers.ts` | Verify routing of all modules, authenticated API calls, side-effect confirmation and end-to-end regression. |

## Confirmed integration details

- `MainApplication.kt` registers both `SindhuVoicePackage` and `SindhuNativePackage`.
- `SindhuVoicePackage` is declared at the bottom of `SindhuVoiceModule.kt` and exposes `SindhuVoiceModule`.
- `src/services/sindhu-voice.ts` accesses `NativeModules.SindhuVoice`, subscribes to `onTranscript`, and filters non-final transcript events.
- `hooks/use-sindhu-assistant.ts` has a separate Expo recording/transcription path using `expo-audio` and the server transcription endpoint. The UI must not confuse this path with native continuous listening.
- The master Explore screen currently renders nine static cards and labels most as “உருவாக்க வேண்டியது”; these are not module launchers. The screenshot's ten-module list therefore does not match the current Explore source.
- The master Home screen subscribes to native transcript events and calls `submitText`; it also has a native speaker enrollment/verification UI.
- `expo-speech` local device TTS is present, but presence of the package does not prove a natural Tamil female voice is installed on the phone.
- The default Android manifest declares microphone and foreground microphone service permissions and the voice service. Actual Android 14/15/16 foreground-service behavior still requires device validation.

## Non-negotiable release checks

1. Typecheck and lint.
2. Android release build from the integration branch.
3. Install on target Android phone.
4. Native voice status confirms module and microphone permissions.
5. Speak Tamil; transcript event appears once; AI response appears; TTS plays.
6. Verify voice gender/naturalness on the actual device/provider; never label generic system TTS as a natural female voice.
7. Exercise each module's primary flow and permission-denied flow.
8. Confirm no secrets in APK/repository and no paid provider fallback without owner approval.
9. Upload APK artifact and verify the exact downloadable artifact URL while authenticated.
10. Record test evidence and only then mark a module COMPLETE.

## Branch integration warning

The branch comparison previously retrieved for `master` versus `bridge/chatgpt-termux-bridge-20261114` showed substantial two-way divergence. Do not merge the branch wholesale. Port only reviewed commits/files after conflict and behavior review.

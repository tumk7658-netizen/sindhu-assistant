# Project Sindhu

Project Sindhu is a voice-first Tamil/English Android assistant built in the initialized Manus-managed Expo Mobile project. The repository uses Expo SDK 57, Expo Router, React Native/TypeScript, an Express API, and a local Kotlin Expo module. A custom native Android build is required for microphone foreground service, notification access, notification TTS and active-media controls.

The source is designed for permission-scoped, user-confirmed actions—not universal app surveillance or unrestricted autonomous control. It does not promise 24/7 uninterrupted listening, a zero-failure emergency protocol, a particular TTS voice quality/gender, or silent access to other apps. No APK/AAB is claimed until a custom Android build succeeds; device-only behavior still needs a physical-device check.

## Architecture and folder structure

```text
app/
  (tabs)/index.tsx                       # voice-first assistant, settings and confirmation UI
  oauth/callback.tsx                     # existing Manus OAuth callback
hooks/
  use-sindhu-assistant.ts                # audio capture, transcription, AI chat, device TTS
lib/sindhu/
  commands.ts                            # bilingual intent and message types
  command-router.ts                      # deterministic Tamil/English phrase routing
  api.ts                                 # authenticated requests to the Sindhu API
  android-bridge.ts                      # safe native adapter; unavailable outside custom APK
server/_core/
  sindhu.ts                              # authenticated chat/transcription routes and throttling
  sindhu-schemas.ts                     # bounded request validation
  index.ts                               # Express setup and Sindhu route registration
modules/sindhu-voice/
  app.plugin.js                          # Android permissions/service declarations
  expo-module.config.json                # Expo local-module registration
  index.ts                               # typed Kotlin/JS interface
  android/src/main/java/expo/modules/sindhuvoice/
    SindhuVoiceService.kt                # visible microphone foreground service
    SindhuNotificationListener.kt        # allowlisted notifications, offline TTS, RemoteInput
    SindhuVoiceModule.kt                 # JS bridge and active media session controls
  README.md                              # native-module API, permission and limitations guide
assets/images/
  sindhu-mark.svg                        # editable vector mark
  icon.png                               # launcher icon
  android-icon-foreground.png            # Android adaptive foreground
  android-icon-background.png            # adaptive background
  android-icon-monochrome.png            # themed icon mask
  splash-icon.png                        # splash mark
  favicon.png                            # web favicon
scripts/generate-sindhu-icons.py         # reproducible icon raster variants
tests/
  sindhu.command-router.test.ts
  sindhu.request-validation.test.ts
plan.md                                  # approved design, constraints and Android policy references
TODO.md                                  # feature outcomes and their current status
```

The generated Android package (`space.manus.sindhu.t240255751892659`), app scheme, and fixed Preview ports (Metro 8081/API 3000) are preserved. The registered config plugin is `./modules/sindhu-voice/app.plugin.js` in `app.config.ts`.

## What the app does

- Accepts typed questions and short tap-to-record speech; server-side transcription supports Tamil/English code-switching, subject to the installed provider/device.
- Answers knowledge questions through the managed Manus LLM service by default. Tamil answers are requested in concise conversational Tamil; English questions can be answered in English. Law/health answers are general information, not professional advice.
- Uses the installed device TTS engine for assistant responses, prefers `ta-IN` when available and prefers a voice labeled feminine if one is exposed. The app cannot guarantee a particular human-like quality, accent or gender.
- Supports user-confirmed handoffs to the dialer, Google Maps, camera, WhatsApp draft, YouTube search/link and eligible active media-session controls.
- Starts Android background recognition in the currently selected Tamil or English language only after the user taps Start in the visible app and grants microphone plus notification permission. Android shows a persistent notification with Stop; a configured emergency phrase (detection is a separate, default-off setting) updates that notification and opens a user-reviewed safety flow.
- Optionally reads exposed notifications only from apps the user allowlists after enabling Android Notification Access. Native read-aloud is off by default, uses a local offline TTS voice when available, and has a separate default-off control for speaking while locked. A reply is possible only when the source notification exposes a supported Android `RemoteInput` action.

The app does not read call logs, private app storage, arbitrary app screens or all installed-app content. It does not silently call/message/share location. An emergency phrase is an alert, not an automatic emergency call; permission, speech recognition, OS policy and network/device conditions can still fail. Audio sent to the Android `SpeechRecognizer` is handled under the selected device/provider's processing policy. Tap recordings use a temporary cache file that is deleted after transcription/failure and best-effort on screen exit; audio is not retained as app data.

## Setup and development

1. Use the existing initialized Manus-managed project and its pinned lockfile. The project uses `pnpm@9.12.0`; do not replace the Expo starter or change runtime ports.
2. Synchronize the starter database schema before the first OAuth/API traffic:

   ```bash
   pnpm install --frozen-lockfile
   pnpm db:push
   ```

3. Start Metro and API together:

   ```bash
   pnpm dev
   ```

   `pnpm dev` starts Expo Web/Metro at port 8081 and the Express API at port 3000. In Manus, wait for both listeners before opening Preview. Expo Go and Web Preview show the UI but do not include the Kotlin module.
4. Sign in using the app's Manus OAuth button before AI chat or cloud transcription. The server independently rejects anonymous AI/transcription requests. Typed local phone handoffs and the user-started Android recognizer do not require sign-in; an unauthenticated AI question still receives a sign-in error. The app does not store provider API keys in its UI or APK.
5. Run the repository checks:

   ```bash
   pnpm check
   pnpm lint
   pnpm test
   ```

## Secure AI and speech configuration

In Manus Cloud, the server receives managed `MANUS_API_URL` and `MANUS_API_KEY` values at runtime; these are not Expo public variables and must never be copied into the mobile bundle. The default LLM route is `POST $MANUS_API_URL/v1/chat/completions`; transcription is `POST $MANUS_API_URL/v1/audio/transcriptions`.

Optional OpenAI-compatible providers can be configured as protected server/project secrets (not in source, app preferences, `EXPO_PUBLIC_*`, or logs):

| Purpose | Server-only variables |
| --- | --- |
| LLM override | `SINDHU_LLM_BASE_URL`, `SINDHU_LLM_API_KEY`, optional `SINDHU_LLM_MODEL` |
| STT override | `SINDHU_STT_BASE_URL`, `SINDHU_STT_API_KEY`, optional `SINDHU_STT_MODEL` |

Set each provider's base URL and key together. If no override is configured, Sindhu uses Manus-managed services. The LLM model may be omitted to use the platform default; STT defaults to `whisper-1`. API requests require a valid Manus session and are bounded/rate-limited. Per-user custom API-key management and hosted TTS-provider setup are not included; TTS uses device engines.

## Android permissions and native build

The config plugin declares `RECORD_AUDIO`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MICROPHONE` and `POST_NOTIFICATIONS`, plus the visible microphone service and special notification-listener service. Camera and location permissions are requested only when the user starts the corresponding flow. Notification Access is a special system setting, not a normal runtime permission. There is no call-log permission or Accessibility Service.

For an official APK/AAB, save/checkpoint the intended source in the Manus-managed project and use the Dashboard's **Build Android** action. Confirm the exact build result before claiming an APK/AAB. A checkpoint alone is not a compiled artifact.

For a local debug APK, use a supported Node/pnpm setup plus Android Studio/Android SDK and the JDK expected by the generated Expo Gradle project:

The project pins pnpm 9.12.0 and the generated wrapper pins Gradle 9.3.1. Node 22.x and JDK 21 are recommended for CI parity. Install the Android SDK platform/build-tools required by the Gradle configuration Expo generates; avoid hardcoding different `compileSdk` values.

```bash
pnpm install --frozen-lockfile
pnpm exec expo prebuild --platform android --no-install
cd android
./gradlew assembleDebug
```

The debug APK is normally written to `android/app/build/outputs/apk/debug/app-debug.apk`. Install it on a physical device, grant permissions explicitly, and verify foreground notification/Stop behavior, background/locked-screen recognition, Tamil voice availability, notification allowlist/replies, local notification TTS, camera/location handoffs and media-session controls. Expo Go cannot validate any of those native-only behaviors. Do not run a release Gradle build inside the resident Metro/API server process.

### CI and GitHub Actions guidance

For a CI source-check job, use the repository's lockfile and pinned pnpm version, install with `pnpm install --frozen-lockfile`, then run `pnpm check`, `pnpm lint` and `pnpm test`. Do not use floating dependency versions or run `pnpm update` in CI.

For a separate Android debug-artifact job, provision Java and Android SDK components that match the Gradle files generated by this Expo SDK, run `pnpm exec expo prebuild --platform android --no-install`, then build using the generated `android/gradlew assembleDebug` wrapper and upload `android/app/build/outputs/apk/debug/app-debug.apk`. Keep `ANDROID_HOME`/SDK setup on the runner; do not commit `android/local.properties`. Release signing keys and passwords belong in CI secret storage, never in Git. Re-run prebuild after changing Expo plugins or native dependencies, and build a fresh custom binary after changes to `modules/sindhu-voice`.

## Useful source references

- Approved scope, design and official Android-policy sources: [`plan.md`](plan.md)
- Native API, manifest declarations and limitations: [`modules/sindhu-voice/README.md`](modules/sindhu-voice/README.md)
- Current deliverable status and still-unverified device outcomes: [`TODO.md`](TODO.md)

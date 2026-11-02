# Project Sindhu — Revised Implementation Plan

## Delivery target

Continue in the initialized Manus-managed Mobile project. Its fixed stack is Expo Router, React Native, TypeScript, NativeWind, Express/tRPC and Drizzle. This is not a Kotlin-only or Flutter repository; Kotlin components can be added through an Expo config plugin and must be built in a custom Android binary. Keep the generated Android package (`space.manus.sindhu.t240255751892659`), scheme, app configuration and fixed runtime ports (Metro 8081 and API 3000).

The deliverable will be source code, documentation and a Dashboard-ready native build configuration. An APK/AAB will only be claimed if the Dashboard's Android build actually succeeds. Expo Go and web Preview cannot verify native foreground services, notification access, lock-screen behavior, or device TTS.

## Revised scope for the requested upgrades

### Voice-first Tamil and English assistant

The main screen will prioritize voice. The assistant will speak responses by default when the device reports a usable Tamil or English TTS voice, while keeping a concise transcript, recording state and stop/mute controls visible. Tamil responses will request the `ta-IN` locale. The app can prefer a Tamil-India voice and a feminine voice when the installed TTS engine exposes suitable choices, but it cannot guarantee a particular accent, gender, naturalness or quality on every device. The native TTS APIs expose only voices supplied by installed engines and indicate whether a locale is available [1].

“95% voice” will be treated as a product-design target, not a measurable device-independent guarantee. Text remains available for transcripts, corrections, permission errors, privacy, and accessibility. The user can switch between Tamil and English and can disable read-aloud.

### Visible, user-started background listening

Add a Kotlin microphone foreground service behind an explicit Start/Stop control. The user must start it from the visible app after granting microphone access. While active, Android shows an ongoing notification with a stop action. The manifest declares the microphone foreground-service type and permissions for supported Android versions. Android requires the relevant service type and runtime microphone permission; for newer Android versions, microphone services that need while-in-use access generally must be started while the app is visible [2] [3].

This design can continue an opted-in listening session while the user minimizes the app or locks the screen on supported devices, but it cannot promise 24/7 uptime, zero interruption, wake-on-boot, or unrestricted hotword activation. Android, the speech-recognition provider, battery policy, process pressure, network and permission state can interrupt recognition. There will be no covert listening, hidden microphone status, automatic boot-start, or false “always listening” indicator. A lost service or recognizer returns the app to a clear stopped/error state and offers a user restart.

### Notifications, messaging and installed apps

Do not implement universal access to arbitrary app screens, private app storage, or all installed-app contents. Android does not provide one general-purpose app API for this. Do not use AccessibilityService to autonomously inspect or operate other apps; Google Play restricts that API, requires disclosures and consent for non-accessibility use, and prohibits using it for autonomous action/decision flows [4].

As an opt-in alternative, include an Android `NotificationListenerService` prototype with a clear disclosure, an Android Settings authorization step, and a user-controlled allowlist of apps. It may read notification text that the source app actually exposes, only when the user enables the feature. Notification content stays on-device and is not stored or sent to the AI service. Some apps hide message text, and Android/app privacy settings can prevent reading it. Replies may be offered only when the source notification already exposes a reply action; the app can pass text through that notification's `RemoteInput` action rather than bypassing the messaging app [5] [6].

Other messaging actions use official app handoffs: WhatsApp can be opened with a user-approved prefilled draft, but Sindhu cannot claim general access to WhatsApp's private inbox or send silent messages. For installed apps, use targeted Android intents/deep links or supported APIs; do not request broad package visibility unless a documented, policy-approved need exists.

### Media and device functions

Support opening YouTube search or a requested video link in the installed YouTube app/browser. Do not promise to force playback inside YouTube or bypass its interaction rules. Media play/pause/skip will be sent only to an active Android media session that exposes those controls, using the notification/media integration and user authorization. Camera/photo selection, Maps directions/search, and phone dialing use their supported Expo/native or Android intent surfaces. For ordinary phone calls, default to opening the dialer with the number for user review rather than silently placing the call [7]. Sensitive system settings remain under Android's system UI and user confirmation.

### Emergency phrase flow

A user-configured phrase can be recognized only after the separate, default-off detection toggle is enabled and only during an explicitly active microphone session. It opens a dedicated emergency flow with audible confirmation, a visible cancel action, and user-selected options; no timed cancellation window is implied. Location is retrieved only after prior opt-in and is shown before sharing. Calling a contact opens the dialer; location sharing opens a prefilled share/SMS action for user approval. The app will not silently place an emergency-services call, secretly track location, or claim a failsafe/zero-delay/zero-failure emergency protocol. Speech recognition can miss or falsely detect words, and network/location/device availability can fail; the screen will explain those limits.

### AI and provider key configuration

Tamil/English knowledge answers and optional transcription use server-side Manus services by default. Optional external OpenAI-compatible LLM or Whisper-compatible STT providers can be configured with protected server/project secrets and are read only by the Express backend. TTS uses the Android/iOS/browser speech engine installed on the device; a separate hosted TTS provider is not implemented in this version. No API key is embedded in the APK, returned to JavaScript, or stored as plaintext in app preferences. The initial settings UI may show the configured AI/STT provider state; it will not expose a raw project-level API-key field. Per-user custom keys would require authenticated, encrypted server-side secret storage and are outside this implementation.

AI and transcription endpoints require the starter's Manus sign-in session; anonymous requests are rejected. The app shows an explicit sign-in action when no session is available, and the server independently validates the session before using billable AI services.

### Safety and privacy defaults

Sensitive actions always require an explicit user action or confirmation. Never store audio or notification bodies by default; do not log transcripts, secrets, message contents, or emergency locations. Provide separate toggles for microphone listening, notification read-aloud, locked-screen notification read-aloud, Tamil/English assistant TTS, and emergency phrase detection (off by default). Grant only the permissions needed for each enabled feature.

## Architecture and project structure

```text
app/
  (tabs)/index.tsx                    # voice-first assistant, confirmation and safety UI
hooks/use-sindhu-assistant.ts         # capture, authenticated chat/transcription, TTS state
lib/sindhu/
  command-router.ts                    # deterministic Tamil/English intent routing
  commands.ts                          # typed intents and confirmation data
  api.ts                               # authenticated app calls to Sindhu routes
  android-bridge.ts                    # safe no-op outside the custom Android binary
server/_core/
  sindhu.ts                            # authenticated LLM/STT routes and throttling
  sindhu-schemas.ts                    # bounded request validation
  index.ts                             # JSON parsing, route registration and API startup
modules/sindhu-voice/
  app.plugin.js                        # Android permissions/services manifest wiring
  expo-module.config.json              # Expo local-module autolinking registration
  index.ts                             # typed React Native bridge
  android/src/main/java/...            # microphone FGS, notification listener, media controls
scripts/generate-sindhu-icons.py        # deterministic app/adaptive/splash icon variants
assets/images/                          # vector mark plus distinct launcher/adaptive/splash assets
tests/                                  # bilingual routing and server validation tests
README.md                               # setup, usage, permissions, troubleshooting and APK steps
TODO.md                                 # approved outcomes and evidence-based status
```

Retain starter authentication/runtime/database helpers and generated identifiers. The API server stays on port 3000; Expo stays on 8081. Initialize/synchronize the starter database with `pnpm db:push` as required before API traffic. Use `pnpm check`, `pnpm lint`, and focused tests before checkpoint/build.

## Design direction

**Candidate styles:** restrained Tamil editorial minimalism (0.07); soft glass control room (0.04); warm monochrome field-notes (0.02). Choose restrained Tamil editorial minimalism, following the requested clean, modern, minimalist voice-first direction.

- **Design movement:** contemporary editorial minimalism informed by Tamil letterforms and river-navigation instruments.
- **Core principles:** voice is primary; permission and listening states are explicit; Tamil and English are first-class; actions remain interruptible and user-controlled.
- **Color philosophy:** deep ink and warm ivory support calm readability; river teal signals a currently active, visible microphone state.
- **Layout paradigm:** a compact identity/status band, vertically flowing conversation and a persistent lower voice dock rather than a dense grid.
- **Signature elements:** custom river-current mark, teal active-listening status dot, restrained rounded transcript/answer surfaces.
- **Interaction philosophy:** clear Start/Stop, short spoken confirmations, an emergency cancel affordance, and visible confirmations before cross-app actions.
- **Animation:** no idle motion; use status color and the existing progress indicator only during work; keep any future transition short and respect reduced-motion settings.
- **Typography system:** system sans for English controls and a Tamil-capable system fallback for Tamil; large spoken-answer text and compact secondary metadata; verify glyphs on Android devices.
- **Brand essence:** a transparent bilingual voice companion for questions and phone shortcuts; grounded, clear and attentive.
- **Brand voice:** concise and respectful. Examples: “கேளுங்கள் — தமிழ் அல்லது English.” / “இந்த இடத்தைப் பகிர்வதற்கு முன் உறுதிப்படுத்துங்கள்.”
- **Wordmark & logo:** custom Sindhu wordmark paired with an abstract river bend/wave, distinct from template branding.
- **Signature brand color:** river teal.

## Android build and validation handoff

The production path is a custom Android build, not Expo Go. After implementation, checkpoint the accepted source and use the Dashboard's Android build action for APK/AAB generation. Install on a physical test device and separately verify microphone permission, foreground notification and stop action, locked-screen behavior, Tamil speech recognition and TTS voice availability, notification access/allowlist, supported notification replies, emergency cancel flow, camera, location and app-intent behavior. Emulator/web checks alone do not establish these device-only outcomes. GitHub Actions or local release builds must use the project's pinned Expo SDK/toolchain and lockfile; do not replace the starter or build a release APK inside the resident development server.

## Approval and implementation status

This revised plan was explicitly approved and the described Expo app plus native Android foreground-service and notification-listener source has been implemented. It does not implement universal app surveillance/control, silent cross-app message sending, invisible 24/7 listening, or automatic emergency-service calls/location tracking. Those guarantees are not safe or dependable for this app architecture. Final locked-screen/device behavior still requires a successful custom APK/AAB build and physical-device verification.

## References

[1]: https://developer.android.com/reference/android/speech/tts/TextToSpeech "Android TextToSpeech API reference"
[2]: https://developer.android.com/about/versions/14/changes/fgs-types-required "Android 14 foreground-service type requirements"
[3]: https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start "Restrictions on starting foreground services from the background"
[4]: https://support.google.com/googleplay/android-developer/answer/16558241?hl=en "Google Play policy for sensitive permissions and Accessibility API"
[5]: https://developer.android.com/reference/android/service/notification/NotificationListenerService "Android NotificationListenerService API reference"
[6]: https://developer.android.com/reference/android/app/RemoteInput "Android RemoteInput API reference"
[7]: https://developer.android.com/guide/components/intents-common "Android common intents"

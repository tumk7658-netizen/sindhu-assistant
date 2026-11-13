# Sindhu Voice — Android native module

This local Expo module adds a user-started Android microphone foreground service, an optional allowlisted Android notification listener, on-device notification speech, and guarded active-media transport controls. It is Android-only and requires a custom native binary. It does not record or save audio, store transcripts or notification bodies, upload notification text, inspect other apps' screens/private storage, start at boot, send messages silently, or initiate emergency calls.

## Expo SDK 57 integration

Expo Autolinking discovers `modules/sindhu-voice/expo-module.config.json` in the local `modules/` directory. The Android library uses `expo-module-gradle-plugin`; Kotlin methods are exposed through Expo Modules API. The root `app.config.ts` registers `./modules/sindhu-voice/app.plugin.js`; the plugin idempotently adds microphone/foreground-service/notification permissions, declares the microphone service plus Android notification listener, and exposes the Android speech-recognition service to package visibility queries.

Expo Go, web Preview, and binaries built before this plugin was added do not contain the Kotlin code. Use the Dashboard custom Android build or generate native projects with `pnpm exec expo prebuild --platform android` before compiling locally. No Android SDK release build is claimed by this source handoff.

## Visible listening lifecycle

The app must request `RECORD_AUDIO` and, on Android 13/API 33+, `POST_NOTIFICATIONS` from visible UI. `startListening(languageTag, emergencyPhrase)` refuses background starts and missing permissions, starts an Android microphone foreground service immediately, and shows an ongoing private notification with Stop. Tapping its notification can open Sindhu; it never opens the app by itself. `stopListening()` or the notification Stop action terminates recognition.

The service uses Android `SpeechRecognizer` for free-form recognition and restarts after ordinary no-match/time-out results. It returns `START_NOT_STICKY`; there is no boot receiver or automatic restart after process loss. OS policy, recognition-provider support, network, permissions, battery management and process pressure can interrupt it. A configured emergency phrase is compared locally only during the active session. A match updates the ongoing notification and emits an event; it does not call, message or share location.

## Notifications, read-aloud and replies

Notification access is a special Android setting. Show an in-app disclosure and open `openNotificationAccessSettings()` only after the user's tap. The allowlist starts empty and stores only package names. Sindhu emits notification title/text/key/source/timestamp/reply availability only for allowlisted apps and only when those fields are actually exposed by the source app. Content is transient in memory; it is never stored, logged or sent to Sindhu's AI endpoint.

Native notification read-aloud is off by default. When the user enables it, Sindhu uses an installed offline device TTS voice for an allowlisted notification. A separate, default-off control governs whether it may speak while the device is locked. No suitable offline voice/locale means no background speech; voice quality, accent and gender are device-dependent. The preference state is stored locally, but notification content is not.

Replies are offered only when an active source notification contains a free-form Android `RemoteInput` action. `sendNotificationReply()` dispatches through that existing action; a `true` result means Android accepted the handoff, not that a recipient received/read it. No general inbox access is provided.

## Active media

`controlMedia("play" | "pause" | "next" | "previous" | "stop")` requires Android notification access and sends the requested transport action only to an active media session that exposes it. A `false` result means no eligible session/action was found or the session disappeared. It does not force YouTube playback or control arbitrary apps.

## JavaScript API

The app normally uses `lib/sindhu/android-bridge.ts`, which safely reports native capability absence in Web Preview and Expo Go. Direct module usage has this shape:

```ts
import { SindhuVoice } from "../../modules/sindhu-voice";

await SindhuVoice.startListening("ta-IN", "சிந்து பாதுகாப்பு சொல்");
const transcript = SindhuVoice.addTranscriptListener((event) => {
  // Keep recognition results in memory; do not log or persist them by default.
});
SindhuVoice.setNotificationAllowlist(["com.whatsapp"]);
SindhuVoice.setNotificationReadAloud(true, false, "ta-IN"); // locked playback remains off
const notification = SindhuVoice.addNotificationListener((event) => {
  // Offer a reply only when event.hasReply is true.
});
const mediaAccepted = SindhuVoice.controlMedia("pause");
await SindhuVoice.stopListening();
transcript.remove();
notification.remove();
```

Other methods include `getStatus()`, `hasNotificationAccess()`, `openNotificationAccessSettings()`, and `sendNotificationReply(notificationKey, text)`. Native method calls throw an explanatory error if the module is unavailable on the current platform/build.

## Limitations and device validation

Speech recognition may be unavailable in Expo Go or on a device without a usable provider. Background/locked-screen recognition is an opt-in foreground-service use case, not a promise of 24/7 uptime, always-on hotwording, or failure-proof emergency handling. Notification text and reply actions vary by app and privacy settings; notification access is not universal inbox access. Native manifest merging, Android compilation, Tamil recognition/TTS availability, media session dispatch, camera/location intents and locked-screen behavior require a custom build and physical-device testing. Those device-only results are not verified in this source handoff.

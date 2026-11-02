# Project Sindhu — ToDo

## Tamil/English voice-first assistant and knowledge answers — source implemented; service/device validation open

- The AI assistant, Sindhu Core, responds to natural, conversational Tamil commands (இயல்பான தமிழ் மொழி) as well as English.
- The advanced knowledge engine answers complex and diverse queries ranging from quantum physics and science to law, daily utilities, and general knowledge fluently in Tamil.
- The app prioritizes voice interaction, supports microphone input and spoken responses, and keeps concise transcripts, corrections, permission/error states, privacy controls, and accessibility text available.
- The assistant uses a Tamil-India (`ta-IN`) TTS voice when one is available and prefers a feminine voice when the installed engine exposes a suitable option; the app does not claim a guaranteed accent, gender, or natural-sounding voice on every device.
- The request that at least 95% of interaction be voice is treated as a design target, not a device-independent measured guarantee.
- Responses and transcription use server-side managed AI services by default. External provider credentials stay in protected server/project configuration, never in the APK, JavaScript bundle, logs, or plaintext app preferences.
- AI and transcription endpoints require a valid starter Manus sign-in session; anonymous requests are rejected, the app provides an explicit sign-in action, and the server checks the session before using billable services.

## User-started Android background listening and emergency phrase flow — source implemented; native-device validation open

- The background assistant should run when the app is minimized or the phone screen is locked. The approved implementation starts microphone capture only from a visible app screen after permission is granted, runs it as an Android microphone foreground service with an ongoing notification and a stop action, and explains device/OS/provider interruptions. It does not claim hidden, automatic-at-boot, uninterrupted 24/7, zero-disruption, or unrestricted hotword listening.
- Voice input supports natural Tamil and English commands; Tamil recognition depends on the installed recognition provider and device support.
- A user-configured emergency phrase is recognized only after the separate, default-off detection toggle is enabled and only during an explicitly active listening session. It updates the foreground notification and opens an emergency flow with audible feedback and a cancel action; location requires prior opt-in and confirmation before sharing; calling opens the dialer for user review. The app does not silently call emergency services, track location covertly, or promise zero delay/failure.

## Phone, notifications, messaging, navigation, camera, and media handoffs — source implemented; native-device validation open

- Call management can open the system dialer with a selected number for user confirmation. Direct call-log reading/control is not part of the approved implementation without restricted role/permission and policy review.
- WhatsApp integration can prepare and open a user-approved message draft. Sindhu does not claim access to WhatsApp's private inbox or silently send messages.
- An optional Android Notification Listener reads only notification content actually exposed by an app after the user enables Android notification access and selects allowed apps. Content remains on-device, is not stored or sent to the AI backend, and may be unavailable when a source app hides it. Optional notification read-aloud is off by default and uses an installed offline device voice; a separate locked-screen read-aloud toggle is off by default. A reply is available only when the source notification exposes a reply action.
- Installed-app integration uses supported targeted intents, deep links, or public APIs; the app does not inspect arbitrary app screens/private storage or provide universal control of all installed apps.
- Navigation/location can use user permission to obtain location and open Maps search/directions; starting navigation or sharing a location requires user action.
- Camera and basic media actions provide user-triggered camera/photo selection and system handoffs.
- YouTube commands open a search or requested link in the installed app/browser rather than forcing playback. Playback controls target only active media sessions that expose the requested controls.
- Sensitive settings and cross-app actions remain under system UI and user confirmation.

## Permission-scoped safety, privacy, and reliability — source implemented; native-device validation open

- Listening, notification read-aloud, locked-screen notification read-aloud, Tamil/English assistant TTS, and emergency phrase detection have separate visible controls and disclosures.
- Audio recordings, notification bodies, transcripts, and emergency locations are not stored by default and are not written to logs.
- The app provides clear stopped/error/retry states if microphone service, speech recognition, network, permissions, or a system handoff fails; it does not claim that every action is failure-proof.
- There is no covert listening, hidden microphone status, automatic app launch on boot, silent message send, or autonomous emergency call.

## Production-ready structure and Android build handoff — source/docs complete; APK and device validation open

- Deliver readable source within the initialized Expo Router/React Native/TypeScript starter, including the voice-first screen, assistant state hook, bilingual command router, server AI/transcription adapters, and tests.
- Include Kotlin/Android integration source for the user-started microphone foreground service and opt-in notification listener, with an Expo config plugin, Android permissions/manifest wiring, clear stop/disable paths, and build notes.
- Preserve the generated package/scheme and the fixed Expo Metro 8081/API 3000 runtime. Do not replace the starter framework.
- Document setup and execution (`pnpm db:push`, `pnpm dev`), checks (`pnpm check`, `pnpm lint`, focused tests), required Android permissions and device checks, Expo Go versus custom native build behavior, and the Dashboard APK/AAB handoff.
- Provide a distinct Sindhu launcher/adaptive/splash identity. An APK/AAB is reported only after its Dashboard build succeeds, and foreground-service/notification/locked-screen/TTS behavior is reported only after native-device validation.

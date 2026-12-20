# Sindhu — 10 Module Completion Baseline

This branch is a protected implementation workspace. Do not overwrite or delete existing user code. Integrate incrementally and preserve the existing UI and backend.

## Product-wide acceptance gates
- Every module card opens a working module screen; no placeholder-only actions.
- Every online capability reports backend/auth/quota errors visibly and never claims success without verified results.
- Tamil-first UI; accept Tamil script, Tanglish and English.
- Owner-controlled permissions; no secret, token or raw audio committed to source control or embedded in the APK.
- Offline/online capability is explicit. No paid fallback without owner approval.
- Android build, lint/typecheck, backend tests, API smoke tests and device acceptance tests must pass before release.

## Ten modules and required completion criteria

1. Voice Intelligence
   - Microphone permission and push-to-talk recording/recognition.
   - Tamil/Tanglish/English transcription with clear unsupported/offline state.
   - Send transcript to authenticated conversation API with context.
   - Render text response and play natural Tamil female TTS through a replaceable provider adapter.
   - Handle interruption, retries, network errors, empty transcript and playback stop.
   - Background/wake-word listening is opt-in, foreground-service based, visibly indicated, battery-tested and separately gated.

2. Smart Memory
   - Owner-visible memory records, add/edit/delete/export controls and source/time metadata.
   - Retrieve relevant memories for chat; user can disable memory.
   - Never store secrets or sensitive data without explicit consent.

3. Personal Manager
   - Tasks, reminders, recurring schedules, due dates, completion state and notification permissions.
   - Persist locally and sync only through authenticated backend where configured.
   - Verify notification delivery and timezone behavior.

4. Vision Intelligence
   - User-selected image/document capture and upload with consent.
   - Image understanding response with loading, failure and retry states.
   - No background camera capture.

5. Creative Studio
   - Working image/audio/video creation entry points only where provider is configured.
   - Show provider availability, output status and saved result.
   - Do not show fake generated outputs or nonfunctional controls.

6. Research Intelligence
   - Search adapter with citations, source links, loading/error states and query history.
   - Clearly distinguish sourced facts from model-generated analysis.

7. Document Intelligence
   - Android document picker, PDF/text extraction, summary and Q&A.
   - Preserve original files; handle scans/OCR limitations and large-file errors.

8. Emergency Assistant
   - Configurable emergency contacts and user-approved quick actions.
   - Explicit confirmation before calls/messages/location sharing.
   - No silent tracking or automatic external contact.

9. Device Control
   - Implement only Android APIs actually available to this app and user-granted permissions.
   - Show permission state and explain unsupported/restricted system controls.
   - Never bypass Android security or accessibility consent.

10. Unified Personal Assistant / orchestration
   - One conversation surface coordinating modules through typed allow-listed tools.
   - Permission checks, confirmation for side effects, execution logs and post-action verification.
   - Context continuity across text and voice.

## Current verified repository observations (2026-12-20)
- The master branch package manifest includes expo-audio and expo-speech, but those dependencies alone do not implement speech recognition or a complete voice conversation.
- The voice roadmap on master says implementation and live voice tests are pending; it lists STT/TTS/model candidates rather than verified integrations.
- The master package manifest scripts do not currently expose a complete app/backend test-and-release pipeline.
- master and bridge/chatgpt-termux-bridge-20261114 are diverged (62 commits ahead and 63 behind from the comparison). Do not merge blindly; audit and selectively port changes.
- The existing APK artifact/build is not proof that these ten modules pass runtime acceptance tests.

## Implementation order
1. Audit and preserve all branches; compare UI, backend, bridge and workflow changes.
2. Establish build/lint/typecheck/backend smoke tests on a clean integration branch.
3. Complete the authenticated text assistant and tool orchestration.
4. Complete push-to-talk STT → assistant → TTS and test on the target Android phone.
5. Implement and test modules 2–9 against their acceptance criteria.
6. Run full regression and release gates; publish APK only after all checks pass.

## Status vocabulary
- COMPLETE: implemented, tests pass, and target-device acceptance evidence exists.
- PARTIAL: some implementation exists but at least one acceptance criterion is missing.
- NOT STARTED: no implementation found.
- BLOCKED: requires an external credential, user permission, hardware or provider unavailable to the project.

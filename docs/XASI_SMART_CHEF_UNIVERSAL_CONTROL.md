# XASI Smart Chef + Universal Phone Control

## Smart Chef foundation
- File-based route: `/chef`; offline starter catalog in `lib/xasi/chef/recipe-catalog.ts`.
- Initial curated recipes cover Tamil vegetarian/non-vegetarian, Indian vegetarian, Chinese-style vegetarian/non-vegetarian and global vegetarian categories.
- Ingredient quantities scale from base servings; each recipe includes prep/cook duration, step instructions, optional heat guidance, tips and allergen notes.
- Tamil TTS uses the existing `expo-speech` voice; live voice commands reuse the existing Sindhu Android speech listener: “அடுத்து”, “மீண்டும்”, “பொருட்கள்”, “அளவு”, “நிறுத்து”.
- This is a starter catalog, not an exhaustive corpus of every Tamil Nadu or world recipe. A verified recipe ingestion/content pipeline and broader curated data are still required. Do not scrape copyrighted cookbooks or copy unlicensed recipe text. Recipe times are estimates; verify doneness and food safety.

## Universal phone control foundation
- Route: `/automation`; per-action approval registry is stored locally in Android SecureStore.
- Native Android bridge supports launch-by-package, HTTPS deep-link opening, torch control, Airplane Mode settings page, and dialer opening.
- WhatsApp integration opens a prefilled message draft; the user must press Send in WhatsApp.
- YouTube opens a search results page.
- Airplane Mode opens Android settings; Android controls the actual toggle.
- Phone dialing opens the dialer; the user must place the call.
- Installed-app discovery/selection UI, voice-intent routing from the global assistant, and action audit/revocation flows need further integration and testing.

## Explicitly not enabled yet
- Automatic answering and spoken replies to calls: requires a dedicated Android default-dialer/InCallService implementation, role request, foreground/lifecycle handling, emergency-call safeguards and real-device tests.
- Forwarding only selected callers: carrier/telephony forwarding support and a user-configured forwarding destination are required; this module does not silently redirect calls.
- Sending WhatsApp messages without a final user confirmation: not implemented.
- Silent global UI automation across arbitrary apps: not implemented. Any future AccessibilityService must be opt-in, clearly disclosed, restricted to approved workflows, and never bypass app/system security prompts.

## Validation status
- Source files committed on the existing XASI feature branch.
- No Android build, APK, install, or physical-device test has been completed for these additions. Do not mark production-ready until CI, Gradle compilation, permission flows, and real-device voice/action tests pass.
- No paid APIs or paid services are required by this starter implementation.

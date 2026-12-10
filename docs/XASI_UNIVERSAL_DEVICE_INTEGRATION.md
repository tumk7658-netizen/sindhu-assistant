# XASI Universal Device Integration Architecture

## Product goal

XASI is a Tamil-first, voice-first personal assistant for Android, motorcycles, cars and smart-home devices. It must use a capability-based integration layer rather than pretending that every Bluetooth device exposes the same controls.

Target interaction mix: spoken voice is the primary interface (about 90%); text is a fallback. Core voice processing should remain on-device wherever practical, with Tamil speech recognition, interruption/barge-in, low-latency responses and explicit confirmation for consequential actions.

## Non-negotiable operating rules

- ₹0 total cost: no paid API, subscription, billing account, credit card, paid trial, usage-based cloud service or automatic paid fallback.
- Prefer local/offline control and open standards. If a free quota or service becomes unavailable, disable that feature; never switch to a paid tier.
- Request only the Android permissions required for a specific capability, explain them, and let the user revoke them.
- Pairing must be user-initiated. Never scan continuously or connect to unknown devices without consent.
- Keep credentials and device tokens in Android Keystore-backed secure storage; never commit secrets.
- All device actions go through a typed capability registry, permission checks, device-specific adapter and audit/event log.
- Never issue safety-critical vehicle commands, modify ECU firmware/configuration, bypass immobilizers, or send undocumented control frames.
- Never reverse-engineer a vendor app/protocol or tamper with proprietary equipment where the vendor terms prohibit it.
- Voice actions that unlock doors, open gates, change temperature substantially, start engines, or otherwise affect safety/security require confirmation and must respect the device's own authorization model.
- While riding/driving, no interaction may require reading or touching the phone. Navigation/audio prompts must not compete with OEM warnings.

## Integration model

Each discovered device is represented by:
- stable local device ID (random app-generated ID; do not use MAC address as a cross-account identity);
- vendor, model, firmware/version where exposed;
- transport (BLE, Bluetooth Classic, Wi-Fi LAN, Matter, USB/OBD adapter);
- supported capability list (not inferred from device category);
- connection/security state and last-seen time;
- user-granted permissions and trust status.

A capability adapter must declare its operations, read/write classification, confirmation requirement, offline behavior and failure mode. UI and voice commands may call only declared capabilities. Unknown capabilities are unavailable, not guessed.

## Android phone and Bluetooth accessories

Use Android's supported Bluetooth APIs:
- Bluetooth Classic profiles such as HFP for calls/headset audio and A2DP/AVRCP for media where supported by the paired accessory and Android.
- BLE GATT only for devices that publish a documented or openly licensed service/profile, or where the manufacturer explicitly authorizes integration.
- Standard Bluetooth pairing, Android runtime permissions and user-visible connection controls.
- Audio output selection should avoid competing prompts; one selected navigation voice source at a time.

A Bluetooth icon or successful pairing does not mean a device supports arbitrary commands. Bluetooth is a transport, not a universal device-control API.

## TVS Raider 125 TFT DD / SmartXonnect

### Verified from official TVS material
- TVS identifies a TFT DD Raider variant with SmartXonnect, Bluetooth, navigation, call/notification features and voice assistance.
- The 2026 Raider TFT manual describes pairing through the TVS Connect app and sending navigation-assist instructions from the smartphone to the connected cluster.
- The official TVS Connect terms prohibit reverse engineering/decompiling the app or service, tampering with equipment/services, and modifying or adding software/equipment not expressly authorized or compatible.

### API status
- No public third-party developer SDK/API, supported BLE service specification, or written authorization for XASI-to-TFT integration has been verified.
- Therefore the TFT integration is **not confirmed and must remain disabled** until TVS provides a documented supported interface or written permission.
- Do not copy or use undocumented packet layouts, keys, handshakes, app internals, or third-party protocol-reimplementation code.
- Do not interfere with ECU, ABS, engine, throttle, immobilizer, instrument safety warnings or vehicle controls.

### Safe staged plan
1. Phase A (supported now): XASI navigation on the Android phone and user-selected helmet/headset audio. Avoid duplicate prompts if TVS Connect is also speaking.
2. Phase B (official route): request from TVS a third-party developer API/SDK or written integration specification for Raider TFT DD, including pairing/authentication, navigation-message format, permitted data, supported firmware/variant list, licensing, test hardware and support contact.
3. Phase C (only after written authorization): implement a dedicated TVS adapter behind a feature flag; test pairing, reconnect, navigation display, Tamil/voice behavior, firmware compatibility and safe failure on an actual owner-authorized bike.
4. If TVS does not authorize an interface, keep XASI phone/helmet navigation as the supported product path. Never bypass the restriction.

## Cars: capability-based support, not universal promises

A car's Bluetooth connection usually supports a limited set of profiles such as hands-free calling and media control. It does not expose universal access to steering-wheel buttons, dashboard, vehicle sensors or vehicle control.

Support tiers:
- Tier 1 — generic Bluetooth audio/calls: use Android HFP/A2DP/AVRCP through system-supported routing. No car-specific API required.
- Tier 2 — Android Auto: use the supported Android Auto app categories and host capabilities where eligible; this is a projection surface, not a general-purpose vehicle-control API.
- Tier 3 — vehicle-specific OEM API: integrate only where the manufacturer provides documented APIs and grants access for that exact make/model/year/market.
- Tier 4 — OBD-II adapter: optional diagnostic read-only data only after validating the adapter, vehicle protocol, permissions and local laws. Start with non-invasive standard PIDs; do not write ECU commands, clear safety faults, code modules or actuate components.
- Unsupported: undocumented CAN-bus injection, arbitrary Bluetooth commands, immobilizer/security bypass, engine start/stop or steering/braking/throttle control.

The app must show which tier a car supports after the user selects and pairs the vehicle. Never label a vehicle "fully connected" based only on Bluetooth pairing.

## Smart home: TVs, ACs and other appliances

Preferred order:
1. Matter over local Wi-Fi/Thread when the device and Android controller support the exact Matter device type/cluster.
2. Local Home Assistant integration through its documented local API, with user-configured local endpoint and long-lived token stored securely. Do not require Home Assistant Cloud.
3. Manufacturer-documented local LAN APIs/SDKs for the exact model and firmware.
4. IR blaster control only when the phone/accessory actually has IR hardware and the user selects a verified device profile.
5. Bluetooth control only for documented device services.

Examples of capabilities (only if the actual device advertises/supports them): TV power/input/volume, AC power/mode/setpoint/fan, smart-plug power, lights and sensors. Do not assume a generic TV or AC exposes these over Bluetooth. Confirm device state when possible and report "command sent, state unconfirmed" when feedback is absent.

## Routing and navigation integration

- MapLibre + OpenFreeMap remain the selected no-billing map foundation.
- On-device routing is a separate module and must be validated for legal motorcycle routes.
- The TVS TFT is an optional external display target, not the sole navigation output.
- Generic car support uses phone/Android Auto where available; no assumption of a universal car dashboard API.
- Navigation voice is centrally arbitrated so XASI, TVS Connect and headset apps do not speak over each other.

## Security, privacy and safety tests

- Pairing consent, revocation, forgotten-device cleanup and secure token storage.
- No background connection to untrusted devices.
- Verify capabilities per model/firmware; negative tests for unsupported commands.
- Network isolation tests for local-only smart-home operation.
- No secret, personal route history or device identifier in logs/commits.
- Fail closed on disconnect, malformed messages, unknown firmware or authorization errors.
- Riding/driving mode locks out text entry and consequential device actions; use short voice prompts and defer complex actions until stopped.
- Test on actual hardware before marking any adapter supported.

## Implementation sequence

1. Inventory existing Android permissions, audio/TTS, location and secure storage without changing working voice foundations.
2. Build the typed device registry, permission/consent model and connection-state UI.
3. Add Android system Bluetooth audio/call routing (no proprietary device protocol).
4. Add local Matter/Home Assistant adapter research and implement only a testable, documented path.
5. Add vehicle capability profiles and read-only OBD adapter research; do not add ECU writes.
6. Obtain TVS written API/SDK authorization before any TFT-specific adapter work.
7. Add integration tests and a device compatibility matrix; publish supported make/model/firmware only after physical testing.

## Current status

This document is an architecture and compliance plan. It does not claim that Matter, Home Assistant, Android Auto, OBD-II, TVS TFT or smart-appliance adapters have been implemented or hardware-tested. No paid service or billing setup is part of the design.

## Implementation snapshot (2026-12-10)

Implemented in the XASI branch:
- MapLibre React Native `11.5.2` is declared in `package.json`, its Expo config plugin is enabled, and a Madurai-centered native map route is present using the OpenFreeMap Liberty style. The Android project already has New Architecture enabled.
- Android native Bluetooth module supports user-triggered Classic discovery, Android-owned pairing dialogs, paired-device listing, BLE scan, GATT connection, and service/characteristic discovery. It deliberately does not send arbitrary characteristic writes.
- Runtime Bluetooth permission requests are scoped to nearby-device discovery/connection; legacy location permission is requested only on older Android releases.
- Device registry metadata is stored locally with Expo SecureStore. Newly paired Bluetooth devices remain in the paired/unverified state with no inferred control capabilities.
- Local Home Assistant REST integration stores the local endpoint and token in SecureStore, discovers supported entities, and requires explicit per-entity control consent. Matter devices are expected to be commissioned by Home Assistant's Matter integration/Matter Server first; XASI then controls the resulting local Home Assistant entities.
- A native Android map route and Device Hub route are linked from the home screen.
- A GitHub Actions workflow is prepared for lockfile synchronization, Expo diagnostics, TypeScript checks, unit tests, Android release APK build and APK signature verification.

Not yet verified:
- The native package has not yet been installed by a successful `npm ci` in CI; `package-lock.json` must be generated and committed by the CI workflow.
- No successful Gradle build, APK signature verification, APK install, or physical Android/Bluetooth/Matter test has been observed yet.
- The TVS official API request exists as a Gmail draft and repository template; it has not been sent. The TFT adapter remains disabled until TVS grants written authorization or publishes a supported API.
- The Home Assistant adapter has not been tested against a real local Home Assistant/Matter Server instance.

Never describe any of the above unverified items as installed, built, paired or hardware-tested until the corresponding CI/hardware evidence is available.

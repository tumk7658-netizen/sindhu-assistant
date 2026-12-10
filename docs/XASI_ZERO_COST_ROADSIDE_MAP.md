# XASI Zero-Cost Roadside Map

## Non-negotiable cost policy

- No paid SDKs, APIs, hosted routing, paid weather feeds, subscriptions, trials, billing accounts, or credit-card requirements.
- Never configure a payment method or billing-enabled cloud project.
- Do not silently fall back to a paid provider when a free service is unavailable.
- Keep map attribution visible and follow each data provider's terms.
- Prefer on-device processing and user-initiated, size-limited offline downloads.
- If a provider changes its terms or introduces charges, disable that provider rather than incur a charge.

## Selected first map foundation

- Renderer: MapLibre Native / `@maplibre/maplibre-react-native` (open-source; no per-map license fee).
- Basemap: OpenFreeMap public vector tiles (no API key, account, or usage charge stated by provider; commercial use permitted).
- Data: OpenStreetMap via OpenMapTiles/OpenFreeMap; show required attribution.
- Initial visual mode: tilted 3D-style map with extruded buildings, with 2D fallback.
- Do not use Google Maps/3D, Mappls, Mapbox, MapTiler, Stadia, or any provider that requires billing or paid tiers.

OpenFreeMap public service is offered free without map-view/request limits, but is provided as-is and may be discontinued. Its offline download rules currently limit each user-started download to 3,000 tiles and 50 MB, with at most four parallel requests and a unique app User-Agent. Do not implement bulk scraping or background tile harvesting.

## Navigation and roadside imagery decisions

- OpenFreeMap is a basemap only: it does not provide route calculation, directions, geocoding, satellite imagery, or elevation lookup.
- Do not use the public OSRM/Valhalla demo servers as a production dependency or promise their availability.
- Do not embed Mapillary until coverage around the user's actual routes, API access conditions, attribution, and commercial-use terms are verified. Street-level imagery is not live video and will be missing on many roads.
- No Google/Mappls content may be overlaid on the OpenFreeMap map.
- Speed-breaker, pothole, dangerous-curve, and road-condition alerts must be labelled as verified, community-reported, or unknown; never fabricate them.

## Tamil voice

- Reuse the app's existing `expo-speech` / Android TTS path first; request Tamil (ta-IN), test the device's installed Tamil voices, and speak alerts without requiring a cloud TTS API.
- Do not add a cloud voice provider.
- Piper Tamil can be evaluated later as an optional offline model. Do not commit its ~64 MB model into Git; first validate the license, Android ONNX runtime compatibility, APK size, and voice quality on the target phone.

## Integration gates

1. Check SDK compatibility and package-lock changes before adding MapLibre native dependency.
2. Add MapLibre config plugin and native map screen only together with a regenerated lockfile.
3. Build and run an Android development APK; verify map render, 3D building tilt, GPS permission, Tamil TTS, and low-memory behavior.
4. Test actual OpenFreeMap coverage and network use around Salem; never assume coverage or navigation correctness.
5. Only then add offline downloads, with explicit user initiation and strict size limits.
6. No deploy/build service that can incur charges may be used without a verified zero-cost path.

## Current implementation status

This document records the approved architecture and safety gates. It does not claim that the native MapLibre package, a map screen, routing, street imagery, or Piper has already been installed or tested. Those changes require dependency-lock regeneration and a successful Android build.

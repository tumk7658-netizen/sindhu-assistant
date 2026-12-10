# XASI Zero-Cost Motorcycle Map — Tamil Nadu Service Area

## Non-negotiable ₹0 policy

- No paid SDKs, APIs, hosted routing, paid weather feeds, subscriptions, trials, billing accounts, or credit-card requirements.
- Never configure a payment method or billing-enabled cloud project.
- Never silently fall back to a paid provider when a free service is unavailable.
- Keep map/data attribution visible and follow each provider's terms.
- Prefer on-device processing and user-initiated, size-limited offline downloads.
- If a provider changes its terms or introduces charges, disable that provider rather than incur a charge.
- No cloud deployment or build service with a possible bill unless a verified zero-cost path is explicitly approved.

## User's operating geography

- Home/base: Madurai, Tamil Nadu.
- Regular work/travel coverage: Tiruchirappalli, Ariyalur, Kodaikanal, Theni, Tirunelveli, Ramanathapuram, Karaikudi, and Pattukkottai.
- Treat these as a multi-district motorcycle travel region, not a Salem-only test area.
- Test map rendering, GPS tracking, route data and offline map packages in this entire region, including hill roads around Kodaikanal/Theni and long-distance inter-district roads.
- Do not assume every minor road, hill road, street name, one-way restriction, bridge or turn is complete in OpenStreetMap; field validation and user correction/reporting are required.

## Motorcycle and rider experience

- Target motorcycle: TVS Raider 125 TFT (TFT DD / SmartXonnect class as stated by the user).
- Phone is the primary XASI display and compute device. Design a hands-free, voice-first ride mode with large glanceable instructions, screen dimming, minimal touch interaction, and Tamil spoken prompts.
- Never require the rider to read or touch the phone while moving. Support safe stop-to-interact behavior.
- Use motorcycle route preferences: prefer legal paved roads, avoid footpaths, cycleways, private roads and unverified shortcuts; warn before unpaved/rough segments where map tags exist; avoid assuming car-only restrictions are valid for motorcycles.
- Hill-route prompts should announce steep/curvy sections only when supported by map data or validated reports; never infer a hazard solely from a road's appearance.
- Record GPS trip history only with clear user control and battery/privacy safeguards.

## TVS Raider TFT / SmartXonnect compatibility

- TVS public product information describes SmartXonnect, Bluetooth and turn-by-turn navigation/voice prompts on the TFT DD variant.
- No public third-party developer API or supported integration interface for sending XASI routes/prompts to the TFT has been verified.
- Do not reverse-engineer the TVS Connect app, pair with undocumented protocols, write to ECU/vehicle systems, or interfere with safety functions.
- First phase: XASI runs navigation and Tamil voice on the phone/helmet audio. Investigate only documented, manufacturer-approved TFT integration later.
- The bike's official display and XASI should not both issue competing turn prompts; provide a user-selectable single voice source.

## Selected map foundation

- Renderer: MapLibre Native / `@maplibre/maplibre-react-native` (open-source; no per-map license fee).
- Basemap: OpenFreeMap public vector tiles (provider states no API key, account or usage charge; commercial use permitted).
- Data: OpenStreetMap via OpenFreeMap/OpenMapTiles; show required attribution.
- Initial visual mode: tilted 3D-style map with extruded buildings, plus 2D fallback.
- This is not photorealistic satellite 3D. Do not describe extruded buildings as live or photographic 3D.
- Do not use Google Maps/3D, Mappls, Mapbox, MapTiler, Stadia, or any provider requiring billing or a paid tier.

OpenFreeMap public service is offered free without map-view/request limits, but is provided as-is and may be discontinued. Its offline download rules currently limit each user-started download to 3,000 tiles and 50 MB, at most four parallel requests, and require a unique app User-Agent. Do not bulk scrape or harvest tiles in the background.

## Offline maps and routing

- Map tiles and route calculation are separate capabilities: OpenFreeMap is a basemap only and does not provide routing, directions, geocoding, satellite imagery or elevation lookup.
- Do not use public OSRM/Valhalla demo servers as production dependencies.
- Investigate on-device BRouter with a carefully reviewed moped/motorcycle profile for offline route calculation; its routing profile must avoid footpaths/cycleways and be tested against real legal motorcycle routes. Treat it as a prototype until verified.
- GraphHopper open-source core is Apache-2.0, but its current project documentation says offline mobile routing is no longer officially supported. Do not rely on a paid GraphHopper Directions API or assume its Android offline support is production-ready.
- No hosted routing API, public demo server or paid fallback.
- Offline map downloads must be explicit, bounded and user initiated; prioritize Madurai and frequently used work corridors. Do not silently download all of Tamil Nadu.

## Roadside / street-level view

- Mapillary states its imagery is free for use, but coverage is uneven and images are not live video.
- Do not claim Roadside View is available on every road. First check actual imagery coverage around Madurai and the listed work corridors.
- Only add Mapillary imagery if API access, token requirements, attribution, display terms and commercial-use conditions are verified with no billing requirement.
- No Google/Mappls content may be overlaid on the OpenFreeMap map.
- If street imagery is absent, show the ordinary 2D/3D map rather than inventing a roadside scene.

## Tamil voice and riding alerts

- Reuse the existing `expo-speech` / Android TTS path first; request Tamil (`ta-IN`) and test the installed device voices without a cloud TTS API.
- Prioritize natural Tamil female and male voice testing, low-latency alerts, interruption handling and spoken destination/turn prompts.
- Do not add a cloud voice provider.
- Piper Tamil may be evaluated later as an optional offline model. Do not commit its ~64 MB model into Git; validate license, Android ONNX compatibility, APK size and voice quality first.
- Alert examples: "முன்னால் வலது திருப்பம்", "முன்னால் வளைவு; வேகத்தைக் குறைக்கவும்", "இந்தச் சாலையில் பள்ளம் இருப்பதாகப் புகார் உள்ளது".
- Distinguish verified map facts, user/community reports and unknown conditions. Never fabricate potholes, speed breakers, dangerous curves, traffic or weather.
- Weather alerts require a genuinely free, no-billing source or locally available official warnings; otherwise omit live weather rather than call a paid API.

## Integration gates

1. Inspect current Expo SDK 58 compatibility and lockfile before adding MapLibre native dependency.
2. Add MapLibre config plugin/native screen only with a regenerated lockfile and successful Android build.
3. Verify map render, 3D building tilt, GPS permission, Tamil TTS, battery use and low-memory behavior.
4. Test coverage across Madurai, Tiruchirappalli, Ariyalur, Kodaikanal, Theni, Tirunelveli, Ramanathapuram, Karaikudi and Pattukkottai.
5. Test motorcycle route legality and mountain-road safety; route guidance is advisory and must not override road signs.
6. Verify Mapillary imagery coverage and terms before enabling Roadside View.
7. Only then add offline downloads with strict per-download limits.
8. No paid account, billing activation, payment method, paid fallback or billable deployment.

## Current implementation status

This document records the target geography, bike-specific constraints, zero-cost architecture and validation gates. It does not claim that MapLibre, BRouter, Mapillary, a map screen, or a TFT connection has already been installed or tested. The repository's current package manifest has no MapLibre dependency. Native SDK installation requires dependency-lock regeneration and a successful Android build.

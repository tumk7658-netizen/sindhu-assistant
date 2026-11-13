import { listSindhuGeofences } from "./geofence-store";
import {
  SindhuGeofence,
  SindhuGeofenceEvaluation,
} from "./geofence-types";

const previousInsideState = new Map<string, boolean>();
const EXIT_HYSTERESIS_METERS = 20;
const MAX_ACCEPTED_ACCURACY_METERS = 100;

let cachedZones: SindhuGeofence[] | null = null;

function distanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const radius = 6371000;
  const rad = (value: number) => value * Math.PI / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) *
      Math.cos(rad(lat2)) *
      Math.sin(dLon / 2) ** 2;

  return radius * 2 * Math.atan2(
    Math.sqrt(a),
    Math.sqrt(1 - a)
  );
}

/**
 * Call after Master authentication.
 * This loads the authorized Safe Zone list once.
 */
export async function initializeSindhuGeofenceMonitor(): Promise<void> {
  cachedZones = await listSindhuGeofences();
  previousInsideState.clear();
}

export async function evaluateSindhuGeofences(
  latitude: number,
  longitude: number,
  accuracyMeters: number | null
): Promise<SindhuGeofenceEvaluation> {
  const evaluatedAt = Date.now();

  if (!cachedZones) {
    throw new Error(
      "Geofence monitor is not initialized. Master authorization required."
    );
  }

  if (
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new Error("Invalid GPS coordinates.");
  }

  const validAccuracy =
    accuracyMeters !== null &&
    Number.isFinite(accuracyMeters) &&
    accuracyMeters >= 0 &&
    accuracyMeters <= MAX_ACCEPTED_ACCURACY_METERS;

  if (!validAccuracy) {
    return {
      evaluatedAt,
      events: [],
      skippedZoneIds: cachedZones
        .filter((zone) => zone.enabled)
        .map((zone) => zone.id),
    };
  }

  const events: SindhuGeofenceEvaluation["events"] = [];
  const skippedZoneIds: string[] = [];

  for (const zone of cachedZones) {
    if (!zone.enabled) continue;

    const distance = distanceMeters(
      latitude,
      longitude,
      zone.latitude,
      zone.longitude
    );

    const previous = previousInsideState.get(zone.id);

    if (previous === undefined) {
      previousInsideState.set(
        zone.id,
        distance <= zone.radiusMeters
      );
      continue;
    }

    const currentlyInside = previous
      ? distance <= zone.radiusMeters + EXIT_HYSTERESIS_METERS
      : distance <= zone.radiusMeters;

    if (currentlyInside !== previous) {
      events.push({
        zoneId: zone.id,
        zoneName: zone.name,
        event: currentlyInside ? "entered" : "exited",
        timestamp: evaluatedAt,
        distanceMeters: Math.round(distance),
      });
    }

    previousInsideState.set(zone.id, currentlyInside);
  }

  return { evaluatedAt, events, skippedZoneIds };
}

export function resetSindhuGeofenceMonitorState(): void {
  previousInsideState.clear();
  cachedZones = null;
}

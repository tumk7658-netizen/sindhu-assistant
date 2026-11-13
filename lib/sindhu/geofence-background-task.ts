import * as TaskManager from "expo-task-manager";
import * as Location from "expo-location";
import * as FileSystem from "expo-file-system/legacy";

import { evaluateSindhuTravelAlerts } from "./travel-alert-service";
import { sendSindhuTravelAlertNotification } from "./travel-notification-service";

export const SINDHU_GEOFENCE_TASK = "SINDHU_BACKGROUND_GEOFENCE_V1";

const ZONE_FILE =
  `${FileSystem.documentDirectory ?? ""}sindhu-geofences-v1.json`;

const STATE_FILE =
  `${FileSystem.documentDirectory ?? ""}sindhu-geofence-runtime-v1.json`;

const MAX_ACCURACY = 100;
const HYSTERESIS = 20;

type Zone = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  enabled: boolean;
};

type RuntimeState = Record<string, boolean>;

function distanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const rad = (n: number) => n * Math.PI / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) *
      Math.cos(rad(lat2)) *
      Math.sin(dLon / 2) ** 2;

  return 6371000 * 2 * Math.atan2(
    Math.sqrt(a),
    Math.sqrt(1 - a)
  );
}

async function readJson<T>(
  path: string,
  fallback: T
): Promise<T> {
  const info = await FileSystem.getInfoAsync(path);

  if (!info.exists) return fallback;

  try {
    return JSON.parse(
      await FileSystem.readAsStringAsync(path)
    ) as T;
  } catch {
    return fallback;
  }
}

async function writeJson<T>(
  path: string,
  value: T
): Promise<void> {
  const temporary = `${path}.tmp`;

  await FileSystem.writeAsStringAsync(
    temporary,
    JSON.stringify(value)
  );

  const existing = await FileSystem.getInfoAsync(path);

  if (existing.exists) {
    await FileSystem.deleteAsync(path, { idempotent: true });
  }

  await FileSystem.moveAsync({
    from: temporary,
    to: path,
  });
}

async function processLocation(
  location: Location.LocationObject
): Promise<void> {
  const latitude = location.coords.latitude;
  const longitude = location.coords.longitude;
  const accuracy = location.coords.accuracy;
  const timestamp = location.timestamp;

  const speedKmh =
    location.coords.speed === null
      ? null
      : Math.max(0, location.coords.speed * 3.6);

  const alerts = evaluateSindhuTravelAlerts({
    latitude,
    longitude,
    accuracyMeters: accuracy,
    speedKmh,
    timestamp,
  });

  for (const alert of alerts) {
    await sendSindhuTravelAlertNotification(alert);
  }

  if (
    accuracy === null ||
    !Number.isFinite(accuracy) ||
    accuracy < 0 ||
    accuracy > MAX_ACCURACY
  ) {
    return;
  }

  const database = await readJson<{
    version: number;
    zones: Zone[];
  }>(ZONE_FILE, { version: 1, zones: [] });

  const state = await readJson<RuntimeState>(STATE_FILE, {});
  const zones = Array.isArray(database.zones) ? database.zones : [];

  for (const zone of zones) {
    if (!zone.enabled) continue;

    const distance = distanceMeters(
      latitude,
      longitude,
      zone.latitude,
      zone.longitude
    );

    const previous = state[zone.id];

    if (previous === undefined) {
      state[zone.id] = distance <= zone.radiusMeters;
      continue;
    }

    const inside = previous
      ? distance <= zone.radiusMeters + HYSTERESIS
      : distance <= zone.radiusMeters;

    if (inside !== previous) {
      const entered = inside;

      await sendSindhuTravelAlertNotification({
        id: `geofence-${zone.id}-${timestamp}`,
        type: entered ? "geofence_entered" : "geofence_exited",
        title: entered ? "Entered Safe Zone" : "Exited Safe Zone",
        message: entered
          ? `Sindhu detected entry into ${zone.name}.`
          : `Sindhu detected exit from ${zone.name}.`,
        timestamp,
        severity: "info",
      });
    }

    state[zone.id] = inside;
  }

  await writeJson(STATE_FILE, state);
}

if (!TaskManager.isTaskDefined(SINDHU_GEOFENCE_TASK)) {
  TaskManager.defineTask(
    SINDHU_GEOFENCE_TASK,
    async ({ data, error }) => {
      if (error) {
        console.error("Sindhu background location task:", error);
        return;
      }

      const payload = data as
        | { locations?: Location.LocationObject[] }
        | undefined;

      const locations = payload?.locations ?? [];

      for (const location of locations) {
        try {
          await processLocation(location);
        } catch (taskError) {
          console.error("Sindhu geofence processing error:", taskError);
        }
      }
    }
  );
}

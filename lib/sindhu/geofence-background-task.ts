import * as TaskManager from "expo-task-manager";
import type * as Location from "expo-location";

export const SINDHU_GEOFENCE_TASK = "SINDHU_BACKGROUND_GEOFENCE_V1";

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
  fileSystem: typeof import("expo-file-system/legacy"),
  path: string,
  fallback: T
): Promise<T> {
  const info = await fileSystem.getInfoAsync(path);

  if (!info.exists) return fallback;

  try {
    return JSON.parse(
      await fileSystem.readAsStringAsync(path)
    ) as T;
  } catch {
    return fallback;
  }
}

async function writeJson<T>(
  fileSystem: typeof import("expo-file-system/legacy"),
  path: string,
  value: T
): Promise<void> {
  const temporary = `${path}.tmp`;

  await fileSystem.writeAsStringAsync(
    temporary,
    JSON.stringify(value)
  );

  const existing = await fileSystem.getInfoAsync(path);

  if (existing.exists) {
    await fileSystem.deleteAsync(path, { idempotent: true });
  }

  await fileSystem.moveAsync({
    from: temporary,
    to: path,
  });
}

async function processLocation(
  location: Location.LocationObject
): Promise<void> {
  const [FileSystem, { evaluateSindhuTravelAlerts }, { sendSindhuTravelAlertNotification }] = await Promise.all([
    import("expo-file-system/legacy"),
    import("./travel-alert-service"),
    import("./travel-notification-service"),
  ]);
  const zoneFile = `${FileSystem.documentDirectory ?? ""}sindhu-geofences-v1.json`;
  const stateFile = `${FileSystem.documentDirectory ?? ""}sindhu-geofence-runtime-v1.json`;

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
  }>(FileSystem, zoneFile, { version: 1, zones: [] });

  const state = await readJson<RuntimeState>(FileSystem, stateFile, {});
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

  await writeJson(FileSystem, stateFile, state);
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

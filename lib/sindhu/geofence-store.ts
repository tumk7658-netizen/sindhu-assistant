import * as FileSystem from "expo-file-system/legacy";
import { verifySindhuMaster } from "./master-biometric-service";
import {
  SindhuGeofence,
  SindhuGeofenceDatabase,
} from "./geofence-types";

const FILE =
  `${FileSystem.documentDirectory ?? ""}sindhu-geofences-v1.json`;

const EMPTY: SindhuGeofenceDatabase = {
  version: 1,
  updatedAt: Date.now(),
  zones: [],
};

let mutationQueue: Promise<void> = Promise.resolve();

async function requireMaster(): Promise<void> {
  const verified = await verifySindhuMaster();
  if (!verified) throw new Error("Master biometric verification required.");
}

async function readInternal(): Promise<SindhuGeofenceDatabase> {
  if (!FileSystem.documentDirectory) {
    throw new Error("Sindhu private storage is unavailable.");
  }

  const info = await FileSystem.getInfoAsync(FILE);

  if (!info.exists) {
    await FileSystem.writeAsStringAsync(FILE, JSON.stringify(EMPTY));
  }

  const raw = await FileSystem.readAsStringAsync(FILE);
  const parsed: unknown = JSON.parse(raw);

  if (
    !parsed ||
    typeof parsed !== "object" ||
    (parsed as SindhuGeofenceDatabase).version !== 1 ||
    !Array.isArray((parsed as SindhuGeofenceDatabase).zones)
  ) {
    throw new Error("Geofence storage is invalid.");
  }

  return parsed as SindhuGeofenceDatabase;
}

async function writeInternal(
  database: SindhuGeofenceDatabase
): Promise<void> {
  const temporary = `${FILE}.tmp`;
  const payload = JSON.stringify({
    ...database,
    updatedAt: Date.now(),
  });

  await FileSystem.writeAsStringAsync(temporary, payload);

  const existing = await FileSystem.getInfoAsync(FILE);
  if (existing.exists) {
    await FileSystem.deleteAsync(FILE, { idempotent: true });
  }

  await FileSystem.moveAsync({ from: temporary, to: FILE });
}

function validateZone(
  zone: Pick<
    SindhuGeofence,
    "name" | "latitude" | "longitude" | "radiusMeters"
  >
): void {
  if (!zone.name.trim()) {
    throw new Error("Safe Zone name is required.");
  }

  if (
    !Number.isFinite(zone.latitude) ||
    zone.latitude < -90 ||
    zone.latitude > 90 ||
    !Number.isFinite(zone.longitude) ||
    zone.longitude < -180 ||
    zone.longitude > 180
  ) {
    throw new Error("Safe Zone coordinates are invalid.");
  }

  if (
    !Number.isFinite(zone.radiusMeters) ||
    zone.radiusMeters < 25 ||
    zone.radiusMeters > 10000
  ) {
    throw new Error("Safe Zone radius must be between 25 and 10000 meters.");
  }
}

async function mutate<T>(
  operation: () => Promise<T>
): Promise<T> {
  const previous = mutationQueue.catch(() => undefined);

  let release!: () => void;
  mutationQueue = new Promise<void>((resolve) => {
    release = resolve;
  });

  await previous;

  try {
    return await operation();
  } finally {
    release();
  }
}

export async function createSindhuGeofence(
  input: Pick<
    SindhuGeofence,
    "name" | "latitude" | "longitude" | "radiusMeters"
  >
): Promise<SindhuGeofence> {
  await requireMaster();
  validateZone(input);

  return mutate(async () => {
    const database = await readInternal();
    const now = Date.now();

    const zone: SindhuGeofence = {
      id: `zone-${now}-${Math.floor(Math.random() * 100000)}`,
      name: input.name.trim(),
      latitude: input.latitude,
      longitude: input.longitude,
      radiusMeters: input.radiusMeters,
      enabled: true,
      createdAt: now,
      updatedAt: now,
    };

    database.zones.push(zone);
    await writeInternal(database);
    return zone;
  });
}

export async function listSindhuGeofences(): Promise<SindhuGeofence[]> {
  await requireMaster();
  const database = await readInternal();
  return database.zones;
}

export async function updateSindhuGeofence(
  id: string,
  changes: Partial<
    Pick<
      SindhuGeofence,
      "name" | "latitude" | "longitude" | "radiusMeters" | "enabled"
    >
  >
): Promise<SindhuGeofence> {
  await requireMaster();

  return mutate(async () => {
    const database = await readInternal();
    const index = database.zones.findIndex((zone) => zone.id === id);

    if (index === -1) throw new Error("Safe Zone was not found.");

    const updated = {
      ...database.zones[index],
      ...changes,
      updatedAt: Date.now(),
    };

    validateZone(updated);
    database.zones[index] = updated;
    await writeInternal(database);
    return updated;
  });
}

export async function deleteSindhuGeofence(id: string): Promise<void> {
  await requireMaster();

  await mutate(async () => {
    const database = await readInternal();
    database.zones = database.zones.filter((zone) => zone.id !== id);
    await writeInternal(database);
  });
}

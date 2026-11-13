import * as FileSystem from "expo-file-system/legacy";

import type {
  SindhuTravelHistory,
  SindhuTravelHistoryPoint,
} from "./travel-history-types";

const HISTORY_FILE =
  `${FileSystem.documentDirectory ?? ""}sindhu-travel-history.json`;

const MAX_HISTORY_POINTS = 5000;

let writeQueue: Promise<void> = Promise.resolve();

function isValidPoint(
  value: unknown
): value is SindhuTravelHistoryPoint {
  if (!value || typeof value !== "object") return false;

  const point = value as SindhuTravelHistoryPoint;

  const validActivities = [
    "stationary",
    "walking",
    "cycling",
    "vehicle",
    "unknown",
  ];

  return (
    Number.isFinite(point.timestamp) &&
    Number.isFinite(point.latitude) &&
    Number.isFinite(point.longitude) &&
    point.latitude >= -90 &&
    point.latitude <= 90 &&
    point.longitude >= -180 &&
    point.longitude <= 180 &&
    Number.isFinite(point.distanceFromPreviousMeters) &&
    point.distanceFromPreviousMeters >= 0 &&
    validActivities.includes(point.activity)
  );
}

async function readHistory(): Promise<SindhuTravelHistory> {
  if (!FileSystem.documentDirectory) {
    throw new Error("Travel history storage unavailable.");
  }

  const info = await FileSystem.getInfoAsync(HISTORY_FILE);

  if (!info.exists) {
    return {
      version: 1,
      updatedAt: Date.now(),
      points: [],
    };
  }

  const raw = await FileSystem.readAsStringAsync(HISTORY_FILE);
  const parsed = JSON.parse(raw) as Partial<SindhuTravelHistory>;

  if (
    parsed.version !== 1 ||
    !Array.isArray(parsed.points)
  ) {
    throw new Error("Travel history format is invalid.");
  }

  return {
    version: 1,
    updatedAt:
      typeof parsed.updatedAt === "number"
        ? parsed.updatedAt
        : Date.now(),
    points: parsed.points
      .filter(isValidPoint)
      .slice(-MAX_HISTORY_POINTS),
  };
}

async function writeHistory(
  history: SindhuTravelHistory
): Promise<void> {
  if (!FileSystem.documentDirectory) {
    throw new Error("Travel history storage unavailable.");
  }

  await FileSystem.writeAsStringAsync(
    HISTORY_FILE,
    JSON.stringify(history)
  );
}

/**
 * Internal storage functions.
 * Call only from an already-authorized Master travel session.
 */
export async function appendSindhuTravelHistoryPoint(
  point: SindhuTravelHistoryPoint
): Promise<void> {
  if (!isValidPoint(point)) {
    throw new Error("Invalid travel history point.");
  }

  writeQueue = writeQueue.then(async () => {
    const history = await readHistory();
    const last = history.points[history.points.length - 1];

    // Ignore duplicate timestamps.
    if (last && last.timestamp === point.timestamp) return;

    history.points.push(point);

    if (history.points.length > MAX_HISTORY_POINTS) {
      history.points.splice(
        0,
        history.points.length - MAX_HISTORY_POINTS
      );
    }

    history.updatedAt = Date.now();

    await writeHistory(history);
  });

  return writeQueue;
}

export async function readSindhuTravelHistoryInternal():
  Promise<SindhuTravelHistory> {
  await writeQueue;
  return readHistory();
}

export async function clearSindhuTravelHistoryInternal():
  Promise<void> {
  writeQueue = writeQueue.then(async () => {
    if (!FileSystem.documentDirectory) return;

    const info = await FileSystem.getInfoAsync(HISTORY_FILE);

    if (info.exists) {
      await FileSystem.deleteAsync(HISTORY_FILE, {
        idempotent: true,
      });
    }
  });

  return writeQueue;
}

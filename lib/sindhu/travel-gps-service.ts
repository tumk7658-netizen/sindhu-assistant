import { nativeSindhu } from "./android-bridge";
import { requestLocationPermission } from "./runtime-permissions";
import { verifySindhuMaster } from "./master-biometric-service";

export type SindhuTravelStatus = {
  active: boolean;
  latitude?: number;
  longitude?: number;
  accuracyMeters?: number;
  speedKmh?: number;
  activity: "unknown" | "walking" | "vehicle";
  timestamp?: number;
};

let travelActive = false;

function detectActivity(speedKmh: number): SindhuTravelStatus["activity"] {
  if (speedKmh < 0) return "unknown";
  if (speedKmh <= 7) return "walking";
  return "vehicle";
}

export async function startSindhuTravel(): Promise<SindhuTravelStatus> {
  const master = await verifySindhuMaster("Master authorization for travel GPS");

  if (!master.authorized) {
    throw new Error("Master verification required.");
  }

  const permission = await requestLocationPermission();

  if (!permission) {
    throw new Error("Location permission denied.");
  }

  const location = await nativeSindhu.getLastKnownLocation();

  travelActive = true;

  const speedKmh =
    location.speedMetersPerSecond == null
      ? undefined
      : location.speedMetersPerSecond * 3.6;

  return {
    active: true,
    latitude: location.latitude,
    longitude: location.longitude,
    accuracyMeters: location.accuracy,
    speedKmh,
    activity:
      speedKmh === undefined ? "unknown" : detectActivity(speedKmh),
    timestamp: location.timestamp,
  };
}

export async function getSindhuTravelStatus(): Promise<SindhuTravelStatus> {
  if (!travelActive) {
    return {
      active: false,
      activity: "unknown",
    };
  }

  const master = await verifySindhuMaster("Master authorization for GPS status");

  if (!master.authorized) {
    throw new Error("Master verification required.");
  }

  const location = await nativeSindhu.getLastKnownLocation();

  // Reject stale location data rather than presenting it as current.
  const age = Date.now() - location.timestamp;

  if (age > 120_000 || age < 0) {
    throw new Error("GPS தகவல் பழையது. புதிய இருப்பிடம் இன்னும் கிடைக்கவில்லை.");
  }

  const speedKmh =
    location.speedMetersPerSecond == null
      ? undefined
      : location.speedMetersPerSecond * 3.6;

  return {
    active: true,
    latitude: location.latitude,
    longitude: location.longitude,
    accuracyMeters: location.accuracy,
    speedKmh,
    activity:
      speedKmh === undefined ? "unknown" : detectActivity(speedKmh),
    timestamp: location.timestamp,
  };
}

export async function stopSindhuTravel(): Promise<boolean> {
  const master = await verifySindhuMaster("Master authorization to stop travel");

  if (!master.authorized) {
    throw new Error("Master verification required.");
  }

  travelActive = false;
  return true;
}

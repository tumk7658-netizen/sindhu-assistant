import { nativeSindhu } from "./android-bridge";
import {
  requestLocationPermission,
} from "./runtime-permissions";

import {
  verifySindhuMaster,
} from "./master-biometric-service";

import {
  validateSindhuGPSLocation,
  calculateSindhuDistanceMeters,
  type SindhuGPSLocation,
} from "./travel-location-validator";

import {
  detectSindhuTravelActivity,
} from "./travel-activity-detector";

import {
  evaluateSindhuTravelSafety,
  createSindhuLocationUnavailableAlert,
} from "./travel-safety-alerts";

import {
  getSindhuTravelSession,
  startSindhuTravelSession,
  updateSindhuTravelSession,
  stopSindhuTravelSession,
} from "./travel-session-store";

let trackingInterval:
  ReturnType<typeof setInterval> | null = null;

let trackingBusy = false;

const TRACKING_INTERVAL_MS = 10000;

async function getAuthorizedMaster(): Promise<boolean> {
  try {
    const result = await verifySindhuMaster();
    return result.authorized === true;
  } catch {
    return false;
  }
}

async function readCurrentLocation():
  Promise<SindhuGPSLocation | null> {
  try {
    const raw = await nativeSindhu.getLastKnownLocation();

    if (!raw) return null;

    const value = raw as {
      latitude?: number;
      longitude?: number;
      accuracy?: number;
      speed?: number;
      timestamp?: number;
      time?: number;
    };

    const location: SindhuGPSLocation = {
      latitude: Number(value.latitude),
      longitude: Number(value.longitude),
      accuracy:
        value.accuracy === undefined
          ? undefined
          : Number(value.accuracy),
      speed:
        value.speed === undefined
          ? undefined
          : Number(value.speed),
      timestamp: Number(
        value.timestamp ?? value.time ?? Date.now()
      ),
    };

    return validateSindhuGPSLocation(location)
      ? location
      : null;
  } catch {
    return null;
  }
}

export async function startSindhuGPSTracking() {
  if (trackingInterval) {
    return {
      success: true,
      message: "Travel tracking is already active.",
    };
  }

  if (!(await getAuthorizedMaster())) {
    return {
      success: false,
      message: "Master biometric verification required.",
    };
  }

  const permission = await requestLocationPermission();

  if (!permission) {
    return {
      success: false,
      message: "Location permission was not granted.",
    };
  }

  const initialLocation = await readCurrentLocation();

  if (!initialLocation) {
    return {
      success: false,
      message: "A valid recent GPS location is unavailable.",
    };
  }

  startSindhuTravelSession();

  const activity =
    detectSindhuTravelActivity(initialLocation);

  updateSindhuTravelSession(
    initialLocation,
    activity.activity,
    0
  );

  trackingInterval = setInterval(() => {
    void refreshSindhuGPSTracking();
  }, TRACKING_INTERVAL_MS);

  return {
    success: true,
    message: "Foreground travel tracking started.",
    location: initialLocation,
    activity: activity.activity,
    alerts: evaluateSindhuTravelSafety(initialLocation),
  };
}

export async function refreshSindhuGPSTracking() {
  if (trackingBusy || !trackingInterval) {
    return {
      success: false,
      message: "Tracking is not ready for an update.",
    };
  }

  trackingBusy = true;

  try {
    const location = await readCurrentLocation();

    if (!location) {
      return {
        success: false,
        message: "GPS location unavailable or outdated.",
        alerts: [createSindhuLocationUnavailableAlert()],
      };
    }

    const session = getSindhuTravelSession();

    let distance = 0;

    if (session.lastLocation) {
      distance = calculateSindhuDistanceMeters(
        session.lastLocation,
        location
      );

      // Reject implausible jumps rather than adding them.
      if (distance > 2000) {
        distance = 0;
      }
    }

    const activity =
      detectSindhuTravelActivity(location);

    updateSindhuTravelSession(
      location,
      activity.activity,
      distance
    );

    return {
      success: true,
      location,
      activity,
      alerts: evaluateSindhuTravelSafety(location),
      session: getSindhuTravelSession(),
    };
  } finally {
    trackingBusy = false;
  }
}

export async function getSindhuGPSTrackingStatus() {
  if (!(await getAuthorizedMaster())) {
    return {
      success: false,
      message: "Master verification required.",
    };
  }

  return {
    success: true,
    session: getSindhuTravelSession(),
  };
}

export async function stopSindhuGPSTracking() {
  if (!(await getAuthorizedMaster())) {
    return {
      success: false,
      message: "Master biometric verification required.",
    };
  }

  if (trackingInterval) {
    clearInterval(trackingInterval);
    trackingInterval = null;
  }

  trackingBusy = false;

  const previous = stopSindhuTravelSession();

  return {
    success: true,
    message: "Travel tracking stopped.",
    session: previous,
  };
}

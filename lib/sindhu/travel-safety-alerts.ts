import type {
  SindhuGPSLocation,
} from "./travel-location-validator";

export type SindhuTravelAlertType =
  | "GPS_INACCURATE"
  | "SPEED_WARNING"
  | "LOCATION_STALE"
  | "LOCATION_UNAVAILABLE";

export type SindhuTravelAlert = {
  type: SindhuTravelAlertType;
  message: string;
  timestamp: number;
};

const SPEED_WARNING_KMH = 80;

export function evaluateSindhuTravelSafety(
  location: SindhuGPSLocation
): SindhuTravelAlert[] {
  const alerts: SindhuTravelAlert[] = [];

  if (
    location.accuracy !== undefined &&
    location.accuracy > 100
  ) {
    alerts.push({
      type: "GPS_INACCURATE",
      message:
        "GPS accuracy is low. Travel location may be inaccurate.",
      timestamp: Date.now(),
    });
  }

  if (location.speed !== undefined) {
    const speedKmh = location.speed * 3.6;

    if (speedKmh > SPEED_WARNING_KMH) {
      alerts.push({
        type: "SPEED_WARNING",
        message:
          "High estimated travel speed detected. Please travel safely and follow road rules.",
        timestamp: Date.now(),
      });
    }
  }

  if (Date.now() - location.timestamp > 60000) {
    alerts.push({
      type: "LOCATION_STALE",
      message:
        "GPS information is older than expected. Refresh location.",
      timestamp: Date.now(),
    });
  }

  return alerts;
}

export function createSindhuLocationUnavailableAlert():
  SindhuTravelAlert {
  return {
    type: "LOCATION_UNAVAILABLE",
    message:
      "Current GPS location is unavailable. Check location permission and device GPS.",
    timestamp: Date.now(),
  };
}

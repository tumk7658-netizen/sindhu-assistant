import type {
  SindhuGPSLocation,
} from "./travel-location-validator";

export type SindhuTravelActivity =
  | "stationary"
  | "walking"
  | "cycling"
  | "vehicle"
  | "unknown";

export type SindhuActivityResult = {
  activity: SindhuTravelActivity;
  speedKmh: number | null;
  confidence: "low" | "medium";
};

export function detectSindhuTravelActivity(
  location: SindhuGPSLocation
): SindhuActivityResult {
  if (
    location.speed === undefined ||
    !Number.isFinite(location.speed)
  ) {
    return {
      activity: "unknown",
      speedKmh: null,
      confidence: "low",
    };
  }

  // Android Location.speed is normally metres per second.
  const speedKmh = location.speed * 3.6;

  if (speedKmh < 1.5) {
    return {
      activity: "stationary",
      speedKmh,
      confidence: "low",
    };
  }

  if (speedKmh < 7) {
    return {
      activity: "walking",
      speedKmh,
      confidence: "low",
    };
  }

  if (speedKmh < 30) {
    return {
      activity: "cycling",
      speedKmh,
      confidence: "low",
    };
  }

  return {
    activity: "vehicle",
    speedKmh,
    confidence: "low",
  };
}

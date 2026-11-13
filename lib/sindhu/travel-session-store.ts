import type {
  SindhuGPSLocation,
} from "./travel-location-validator";

import type {
  SindhuTravelActivity,
} from "./travel-activity-detector";

export type SindhuTravelSession = {
  active: boolean;
  startedAt: number | null;
  lastLocation: SindhuGPSLocation | null;
  activity: SindhuTravelActivity;
  totalDistanceMeters: number;
  lastUpdatedAt: number | null;
};

let session: SindhuTravelSession = {
  active: false,
  startedAt: null,
  lastLocation: null,
  activity: "unknown",
  totalDistanceMeters: 0,
  lastUpdatedAt: null,
};

export function getSindhuTravelSession():
  SindhuTravelSession {
  return { ...session };
}

export function startSindhuTravelSession(): void {
  session = {
    active: true,
    startedAt: Date.now(),
    lastLocation: null,
    activity: "unknown",
    totalDistanceMeters: 0,
    lastUpdatedAt: null,
  };
}

export function updateSindhuTravelSession(
  location: SindhuGPSLocation,
  activity: SindhuTravelActivity,
  additionalDistanceMeters: number
): void {
  if (!session.active) return;

  session = {
    ...session,
    lastLocation: location,
    activity,
    totalDistanceMeters:
      session.totalDistanceMeters +
      Math.max(0, additionalDistanceMeters),
    lastUpdatedAt: Date.now(),
  };
}

export function stopSindhuTravelSession():
  SindhuTravelSession {
  const previous = { ...session };

  session = {
    ...session,
    active: false,
    activity: "unknown",
  };

  return previous;
}

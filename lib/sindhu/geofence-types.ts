export type SindhuGeofence = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
};

export type SindhuGeofenceDatabase = {
  version: 1;
  updatedAt: number;
  zones: SindhuGeofence[];
};

export type SindhuGeofenceEventType = "entered" | "exited";

export type SindhuGeofenceEvent = {
  zoneId: string;
  zoneName: string;
  event: SindhuGeofenceEventType;
  timestamp: number;
  distanceMeters: number;
};

export type SindhuGeofenceEvaluation = {
  evaluatedAt: number;
  events: SindhuGeofenceEvent[];
  skippedZoneIds: string[];
};

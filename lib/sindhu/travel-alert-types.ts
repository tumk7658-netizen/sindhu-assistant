export type SindhuTravelAlertType =
  | "low_gps_accuracy"
  | "high_speed"
  | "stale_location"
  | "geofence_entered"
  | "geofence_exited"
  | "tracking_error";

export type SindhuTravelAlert = {
  id: string;
  type: SindhuTravelAlertType;
  title: string;
  message: string;
  timestamp: number;
  severity: "info" | "warning" | "critical";
};

export type SindhuBackgroundLocation = {
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
  speedKmh: number | null;
  timestamp: number;
};

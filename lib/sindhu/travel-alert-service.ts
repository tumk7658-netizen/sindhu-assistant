import {
  SindhuTravelAlert,
  SindhuBackgroundLocation,
} from "./travel-alert-types";

const cooldowns = new Map<string, number>();

function allowed(key: string): boolean {
  const now = Date.now();
  const previous = cooldowns.get(key) ?? 0;
  if (now - previous < 60000) return false;
  cooldowns.set(key, now);
  return true;
}

function makeAlert(
  type: SindhuTravelAlert["type"],
  title: string,
  message: string,
  severity: SindhuTravelAlert["severity"] = "warning"
): SindhuTravelAlert {
  return {
    id: `${type}-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
    type,
    title,
    message,
    timestamp: Date.now(),
    severity,
  };
}

export function evaluateSindhuTravelAlerts(
  location: SindhuBackgroundLocation
): SindhuTravelAlert[] {
  const alerts: SindhuTravelAlert[] = [];

  if (
    !Number.isFinite(location.latitude) ||
    !Number.isFinite(location.longitude) ||
    location.latitude < -90 ||
    location.latitude > 90 ||
    location.longitude < -180 ||
    location.longitude > 180
  ) {
    return [
      makeAlert(
        "tracking_error",
        "GPS data error",
        "Sindhu received invalid location coordinates."
      ),
    ];
  }

  if (
    location.accuracyMeters !== null &&
    Number.isFinite(location.accuracyMeters) &&
    location.accuracyMeters > 100 &&
    allowed("accuracy")
  ) {
    alerts.push(
      makeAlert(
        "low_gps_accuracy",
        "GPS accuracy is low",
        "The current location may not be precise."
      )
    );
  }

  if (
    location.speedKmh !== null &&
    Number.isFinite(location.speedKmh) &&
    location.speedKmh > 80 &&
    allowed("speed")
  ) {
    alerts.push(
      makeAlert(
        "high_speed",
        "High speed detected",
        "The recorded GPS speed is above 80 km/h."
      )
    );
  }

  const age = Date.now() - location.timestamp;

  if (
    !Number.isFinite(location.timestamp) ||
    age < -30000 ||
    age > 120000
  ) {
    if (allowed("stale")) {
      alerts.push(
        makeAlert(
          "stale_location",
          "Location is outdated",
          "Sindhu has not received a recent GPS position."
        )
      );
    }
  }

  return alerts;
}

export function resetSindhuTravelAlertCooldowns(): void {
  cooldowns.clear();
}

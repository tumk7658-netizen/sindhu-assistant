import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";

import { listSindhuGeofences } from "./geofence-store";
import {
  initializeSindhuTravelNotifications,
} from "./travel-notification-service";

import {
  SINDHU_GEOFENCE_TASK,
} from "./geofence-background-task";

export type SindhuTravelBackgroundOptions = {
  accuracy?: "balanced" | "high" | "highest";
  timeIntervalMs?: number;
  distanceIntervalMeters?: number;
};

export async function startSindhuTravelBackgroundMonitoring(
  options: SindhuTravelBackgroundOptions = {}
): Promise<void> {
  // Master verification is required when reading Safe Zones.
  await listSindhuGeofences();

  await initializeSindhuTravelNotifications();

  const foreground = await Location.requestForegroundPermissionsAsync();

  if (!foreground.granted) {
    throw new Error("Foreground location permission is required.");
  }

  const background = await Location.requestBackgroundPermissionsAsync();

  if (!background.granted) {
    throw new Error("Background location permission is required.");
  }

  if (!TaskManager.isTaskDefined(SINDHU_GEOFENCE_TASK)) {
    throw new Error("Sindhu background task is not registered.");
  }

  const alreadyStarted =
    await Location.hasStartedLocationUpdatesAsync(SINDHU_GEOFENCE_TASK);

  if (alreadyStarted) return;

  await Location.startLocationUpdatesAsync(
    SINDHU_GEOFENCE_TASK,
    {
      accuracy:
        options.accuracy === "balanced"
          ? Location.Accuracy.Balanced
          : options.accuracy === "high"
            ? Location.Accuracy.High
            : Location.Accuracy.Highest,

      timeInterval: Math.max(5000, options.timeIntervalMs ?? 15000),
      distanceInterval: Math.max(
        0,
        options.distanceIntervalMeters ?? 10
      ),

      pausesUpdatesAutomatically: false,

      foregroundService: {
        notificationTitle: "Sindhu Travel Monitoring",
        notificationBody: "Authorized travel and Safe Zone monitoring is active.",
        notificationColor: "#2563EB",
      },
    }
  );
}

export async function stopSindhuTravelBackgroundMonitoring(): Promise<void> {
  const started =
    await Location.hasStartedLocationUpdatesAsync(SINDHU_GEOFENCE_TASK);

  if (started) {
    await Location.stopLocationUpdatesAsync(SINDHU_GEOFENCE_TASK);
  }
}

export async function isSindhuTravelBackgroundMonitoringActive(): Promise<boolean> {
  return Location.hasStartedLocationUpdatesAsync(SINDHU_GEOFENCE_TASK);
}

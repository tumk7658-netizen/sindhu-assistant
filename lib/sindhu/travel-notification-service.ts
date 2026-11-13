import * as Notifications from "expo-notifications";
import { SindhuTravelAlert } from "./travel-alert-types";

export const SINDHU_TRAVEL_CHANNEL = "sindhu-travel-alerts";

export async function initializeSindhuTravelNotifications(): Promise<void> {
  await Notifications.setNotificationChannelAsync(
    SINDHU_TRAVEL_CHANNEL,
    {
      name: "Sindhu Travel Alerts",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      enableVibrate: true,
    }
  );

  const permission = await Notifications.getPermissionsAsync();

  if (!permission.granted) {
    const requested = await Notifications.requestPermissionsAsync();

    if (!requested.granted) {
      throw new Error("Notification permission was not granted.");
    }
  }
}

export async function sendSindhuTravelNotification(
  title: string,
  body: string,
  data?: Record<string, string | number | boolean>
): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      data: data ?? {},
      sound: "default",
    },
    trigger: null,
  });
}

export async function sendSindhuTravelAlertNotification(
  alert: SindhuTravelAlert
): Promise<string> {
  return sendSindhuTravelNotification(
    alert.title,
    alert.message,
    {
      alertId: alert.id,
      alertType: alert.type,
      severity: alert.severity,
    }
  );
}

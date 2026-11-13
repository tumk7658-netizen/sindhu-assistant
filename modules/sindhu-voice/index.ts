import { Platform } from "react-native";
import {
  requireOptionalNativeModule,
  type EventSubscription,
} from "expo-modules-core";

// SINDHU_TRAVEL_TS_V1
export type TravelUpdateEvent = {
  latitude: number;
  longitude: number;
  speedKmh: number;
  gpsSpeedValid?: boolean;
  accuracyMeters: number;
  motionMagnitude?: number;
  activitySource?: string;
  activityConfidence?: number;
  activityRecognitionRegistered?: boolean;
  activity: "STATIONARY_OR_SLOW" | "WALKING_LIKELY" | "BICYCLE_LIKELY" | "VEHICLE_LIKELY" | "UNCERTAIN";
  timestamp: number;
};

export type ListeningStateEvent = {
  active: boolean;
  state: "starting" | "listening" | "stopped" | "error";
  reason?: string;
  errorCode?: number;
};

export type TranscriptEvent = {
  text: string;
  isFinal: boolean;
  languageTag: string;
};

export type EmergencyPhraseEvent = {
  phrase: string;
  recognizedText: string;
};

export type NotificationEvent = {
  key: string;
  packageName: string;
  title: string | null;
  text: string | null;
  postedAt: number;
  hasReply: boolean;
};

export type SindhuVoiceStatus = {
  isListening: boolean;
  hasNotificationAccess: boolean;
  hasRecordAudioPermission: boolean;
  hasPostNotificationsPermission: boolean;
};

type NativeSindhuVoice = {
  addListener(
    eventName: string,
    listener: (payload: any) => void,
  ): EventSubscription;
  startListening(languageTag: string, emergencyPhrase: string | null): Promise<boolean>;
  stopListening(): Promise<void>;
  getStatus(): SindhuVoiceStatus;
  hasNotificationAccess(): boolean;
  openNotificationAccessSettings(): Promise<void>;
  setNotificationAllowlist(packageNames: string[]): void;
  setNotificationReadAloud(enabled: boolean, whileLocked: boolean, languageTag: string): void;
  controlMedia(action: "play" | "pause" | "next" | "previous" | "stop"): boolean;
  sendNotificationReply(notificationKey: string, text: string): Promise<boolean>;
  requestTravelLocationPermission(): Promise<boolean>;
  hasTravelLocationPermission(): Promise<boolean>;
  startTravelTracking(): Promise<boolean>;
  stopTravelTracking(): Promise<boolean>;
};

const native = requireOptionalNativeModule<NativeSindhuVoice>("SindhuVoice");

function getNative(): NativeSindhuVoice {
  if (Platform.OS !== "android" || native == null) {
    throw new Error(
      "SindhuVoice is available only in a custom Android build that includes the native module.",
    );
  }
  return native;
}

/** Android-only APIs. Notification text and transcripts are delivered to JS memory only. */
export const SindhuVoice = {
  get isAvailable(): boolean {
    return Platform.OS === "android" && native != null;
  },

  startListening(
    languageTag: string = "en-IN",
    emergencyPhrase: string | null = null,
  ): Promise<boolean> {
    return getNative().startListening(languageTag, emergencyPhrase);
  },

  stopListening(): Promise<void> {
    return getNative().stopListening();
  },

  getStatus(): SindhuVoiceStatus {
    return getNative().getStatus();
  },

  hasNotificationAccess(): boolean {
    return getNative().hasNotificationAccess();
  },

  openNotificationAccessSettings(): Promise<void> {
    return getNative().openNotificationAccessSettings();
  },

  setNotificationAllowlist(packageNames: string[]): void {
    getNative().setNotificationAllowlist(packageNames);
  },

  setNotificationReadAloud(enabled: boolean, whileLocked: boolean, languageTag: string): void {
    getNative().setNotificationReadAloud(enabled, whileLocked, languageTag);
  },

  controlMedia(action: "play" | "pause" | "next" | "previous" | "stop"): boolean {
    return getNative().controlMedia(action);
  },

  sendNotificationReply(notificationKey: string, text: string): Promise<boolean> {
    return getNative().sendNotificationReply(notificationKey, text);
  },

  hasTravelLocationPermission(): Promise<boolean> {
    return getNative().hasTravelLocationPermission();
  },
  startTravelTracking(): Promise<boolean> {
    return getNative().startTravelTracking();
  },
  stopTravelTracking(): Promise<boolean> {
    return getNative().stopTravelTracking();
  },
  addTravelUpdateListener(
    listener: (event: TravelUpdateEvent) => void,
  ): EventSubscription {
    return getNative().addListener("onTravelUpdate", listener);
  },
  requestTravelLocationPermission(): Promise<boolean> {
    return getNative().requestTravelLocationPermission();
  },

  addListeningStateListener(
    listener: (event: ListeningStateEvent) => void,
  ): EventSubscription {
    return getNative().addListener("onListeningStateChanged", listener);
  },

  addTranscriptListener(
    listener: (event: TranscriptEvent) => void,
  ): EventSubscription {
    return getNative().addListener("onTranscript", listener);
  },

  addEmergencyPhraseListener(
    listener: (event: EmergencyPhraseEvent) => void,
  ): EventSubscription {
    return getNative().addListener("onEmergencyPhraseDetected", listener);
  },

  addNotificationListener(
    listener: (event: NotificationEvent) => void,
  ): EventSubscription {
    return getNative().addListener("onNotification", listener);
  },
};

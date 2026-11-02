import { Platform } from "react-native";
import {
  SindhuVoice,
  type EmergencyPhraseEvent,
  type NotificationEvent,
  type TranscriptEvent,
} from "@/modules/sindhu-voice";
import type { Language, MediaAction } from "./commands";

export type { EmergencyPhraseEvent, NotificationEvent, TranscriptEvent };

export const nativeAndroidAvailable = Platform.OS === "android" && SindhuVoice.isAvailable;

export const nativeSindhu = {
  startListening(language: Language, emergencyPhrase: string | null) {
    if (!nativeAndroidAvailable) return Promise.resolve(false);
    return SindhuVoice.startListening(language === "ta" ? "ta-IN" : "en-IN", emergencyPhrase);
  },
  stopListening() {
    if (!nativeAndroidAvailable) return Promise.resolve();
    return SindhuVoice.stopListening();
  },
  getStatus() {
    if (!nativeAndroidAvailable) return null;
    return SindhuVoice.getStatus();
  },
  hasNotificationAccess() {
    return nativeAndroidAvailable && SindhuVoice.hasNotificationAccess();
  },
  openNotificationAccessSettings() {
    if (!nativeAndroidAvailable) return Promise.resolve(false);
    return SindhuVoice.openNotificationAccessSettings().then(() => true);
  },
  setAllowedPackages(packages: string[]) {
    if (nativeAndroidAvailable) SindhuVoice.setNotificationAllowlist(packages);
  },
  setNotificationReadAloud(enabled: boolean, whileLocked: boolean, languageTag: string) {
    if (nativeAndroidAvailable) {
      SindhuVoice.setNotificationReadAloud(enabled, whileLocked, languageTag);
    }
  },
  async controlMedia(action: MediaAction) {
    if (!nativeAndroidAvailable) return false;
    return SindhuVoice.controlMedia(action);
  },
  replyToNotification(key: string, text: string) {
    if (!nativeAndroidAvailable) return Promise.resolve(false);
    return SindhuVoice.sendNotificationReply(key, text);
  },
  addTranscriptListener(listener: (event: TranscriptEvent) => void) {
    if (!nativeAndroidAvailable) return { remove() {} };
    return SindhuVoice.addTranscriptListener(listener);
  },
  addNotificationListener(listener: (event: NotificationEvent) => void) {
    if (!nativeAndroidAvailable) return { remove() {} };
    return SindhuVoice.addNotificationListener(listener);
  },
  addEmergencyListener(listener: (event: EmergencyPhraseEvent) => void) {
    if (!nativeAndroidAvailable) return { remove() {} };
    return SindhuVoice.addEmergencyPhraseListener(listener);
  },
  addListeningStateListener(listener: Parameters<typeof SindhuVoice.addListeningStateListener>[0]) {
    if (!nativeAndroidAvailable) return { remove() {} };
    return SindhuVoice.addListeningStateListener(listener);
  },
};

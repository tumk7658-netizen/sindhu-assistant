import { Feather } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import * as SecureStore from "expo-secure-store";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Image,
  Linking,
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { ScreenContainer } from "@/components/screen-container";
import { startOAuthLogin } from "@/constants/oauth";
import { useAuth } from "@/hooks/use-auth";
import {
  nativeAndroidAvailable,
  nativeSindhu,
  type NotificationEvent,
} from "@/lib/sindhu/android-bridge";
import type { SindhuCommand } from "@/lib/sindhu/commands";
import { useSindhuAssistant } from "@/hooks/use-sindhu-assistant";

const COLORS = {
  paper: "#F5F3EC",
  surface: "#FFFFFF",
  ink: "#163238",
  muted: "#6F8585",
  border: "#DCE5DF",
  teal: "#0C7772",
  tealWash: "#E2F2EC",
  coral: "#B74D43",
  coralWash: "#F9E9E5",
  navy: "#13353A",
};

const APP_OPTIONS = [
  { label: "WhatsApp", packageName: "com.whatsapp" },
  { label: "Telegram", packageName: "org.telegram.messenger" },
  { label: "Signal", packageName: "org.thoughtcrime.securesms" },
];

const PREF_KEYS = {
  phrase: "sindhu.emergency-phrase.v1",
  emergencyPhraseEnabled: "sindhu.emergency-phrase-detection.enabled.v1",
  emergencyNumber: "sindhu.emergency-contact.v1",
  allowLocation: "sindhu.allow-emergency-location.v1",
  allowlist: "sindhu.notification-allowlist.v1",
  readNotificationsAloud: "sindhu.notification-read-aloud.v1",
  readWhileLocked: "sindhu.notification-read-while-locked.v1",
};

function readInitialListeningState(): boolean {
  if (!nativeAndroidAvailable) return false;
  try {
    return nativeSindhu.getStatus()?.isListening ?? false;
  } catch {
    return false;
  }
}

function readInitialNotificationAccess(): boolean {
  if (!nativeAndroidAvailable) return false;
  try {
    return nativeSindhu.hasNotificationAccess();
  } catch {
    return false;
  }
}

async function readPreference(key: string): Promise<string | null> {
  try {
    if (Platform.OS === "web") return window.localStorage.getItem(key);
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function writePreference(key: string, value: string): Promise<void> {
  try {
    if (Platform.OS === "web") window.localStorage.setItem(key, value);
    else await SecureStore.setItemAsync(key, value);
  } catch {
    // Preferences are optional; permissions and actions remain explicit without them.
  }
}

function commandCopy(command: SindhuCommand) {
  switch (command.kind) {
    case "call":
      return { title: "Open the dialer?", detail: `Review ${command.number} before placing the call.` };
    case "navigate":
      return { title: "Open directions?", detail: `Show a route to ${command.destination} in Maps.` };
    case "camera":
      return { title: "Open the camera?", detail: "The camera opens only after you confirm." };
    case "whatsapp-draft":
      return { title: "Prepare a WhatsApp draft?", detail: "WhatsApp opens with this text; choose a contact and send it there." };
    case "youtube-search":
      return { title: "Search YouTube?", detail: `Open YouTube results for “${command.query}”.` };
    case "media-control":
      return { title: "Control current media?", detail: `Send ${command.action} to an active media session if it supports the action.` };
    case "notification-settings":
      return { title: "Notification access", detail: "Choose which app notifications Sindhu may read on this device." };
    case "emergency":
      return { title: "Safety phrase heard", detail: "This does not call or message anyone. Choose a next step below, or cancel." };
    default:
      return { title: "Sindhu", detail: "That request will be handled as a question." };
  }
}

export default function HomeScreen() {
  const auth = useAuth();
  const assistant = useSindhuAssistant();
  const submitText = assistant.submitText;
  const setAssistantError = assistant.setError;
  const setEmergencyPhrase = assistant.setEmergencyPhrase;
  const setEmergencyPhraseEnabled = assistant.setEmergencyPhraseEnabled;
  const speak = assistant.speak;
  const startRecording = assistant.startRecording;
  const finishRecording = assistant.finishRecording;
  const language = assistant.language;
  const emergencyPhrase = assistant.emergencyPhrase;
  const emergencyPhraseEnabled = assistant.emergencyPhraseEnabled;
  const refreshAuth = auth.refresh;
  const draft = assistant.draft;
  const setDraft = assistant.setDraft;
  const [pendingCommand, setPendingCommand] = useState<SindhuCommand | null>(null);
  const [signInBusy, setSignInBusy] = useState(false);
  const [listeningActive, setListeningActive] = useState(readInitialListeningState);
  const [notificationAccess, setNotificationAccess] = useState(readInitialNotificationAccess);
  const [notifications, setNotifications] = useState<NotificationEvent[]>([]);
  const [notificationReply, setNotificationReply] = useState("");
  const [readNotificationsAloud, setReadNotificationsAloud] = useState(false);
  const [readNotificationsWhileLocked, setReadNotificationsWhileLocked] = useState(false);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [allowedApps, setAllowedApps] = useState<string[]>([]);
  const [emergencyNumber, setEmergencyNumber] = useState("");
  const [allowEmergencyLocation, setAllowEmergencyLocation] = useState(false);
  const [safetySettingsOpen, setSafetySettingsOpen] = useState(false);
  const [lastPhotoUri, setLastPhotoUri] = useState<string | null>(null);
  const [nativeStatusText, setNativeStatusText] = useState("");

  const handleVoiceText = useCallback(
    async (text: string) => {
      const command = await submitText(text);
      if (command) setPendingCommand(command);
    },
    [submitText],
  );

  useEffect(() => {
    let mounted = true;
    void Promise.all([
      readPreference(PREF_KEYS.phrase),
      readPreference(PREF_KEYS.emergencyPhraseEnabled),
      readPreference(PREF_KEYS.emergencyNumber),
      readPreference(PREF_KEYS.allowLocation),
      readPreference(PREF_KEYS.allowlist),
      readPreference(PREF_KEYS.readNotificationsAloud),
      readPreference(PREF_KEYS.readWhileLocked),
    ]).then(([phrase, phraseEnabled, number, allowLocation, allowlist, readAloud, readWhileLocked]) => {
      if (!mounted) return;
      if (phrase !== null) setEmergencyPhrase(phrase);
      setEmergencyPhraseEnabled(phraseEnabled === "true");
      if (number) setEmergencyNumber(number);
      setAllowEmergencyLocation(allowLocation === "true");
      if (allowlist) {
        try {
          const parsed = JSON.parse(allowlist);
          if (Array.isArray(parsed)) setAllowedApps(parsed.filter((item) => typeof item === "string"));
        } catch {
          setAllowedApps([]);
        }
      }
      setReadNotificationsAloud(readAloud === "true");
      setReadNotificationsWhileLocked(readWhileLocked === "true");
      setSettingsLoaded(true);
    });
    return () => {
      mounted = false;
    };
  }, [setEmergencyPhrase, setEmergencyPhraseEnabled]);

  useEffect(() => {
    if (!nativeAndroidAvailable) return;
    const stateSubscription = nativeSindhu.addListeningStateListener((event) => {
      setListeningActive(event.active);
      if (event.state === "error") setNativeStatusText(event.reason || "Listening stopped. Tap to restart.");
      else if (event.state === "listening") setNativeStatusText("Listening with the selected language.");
      else if (event.state === "stopped") setNativeStatusText("Background listening is stopped.");
    });
    const transcriptSubscription = nativeSindhu.addTranscriptListener((event) => {
      if (event.isFinal && event.text.trim()) {
        void handleVoiceText(event.text);
      }
    });
    const emergencySubscription = nativeSindhu.addEmergencyListener((event) => {
      setPendingCommand({ kind: "emergency" });
      setNativeStatusText("Safety phrase recognized. Choose a next step or cancel.");
      speak(event.recognizedText || "Safety phrase heard. Choose a next step or cancel.");
    });
    const notificationSubscription = nativeSindhu.addNotificationListener((event) => {
      if (!allowedApps.includes(event.packageName)) return;
      setNotifications((current) => [event, ...current.filter((item) => item.key !== event.key)].slice(0, 3));
    });
    return () => {
      stateSubscription.remove();
      transcriptSubscription.remove();
      emergencySubscription.remove();
      notificationSubscription.remove();
    };
  }, [allowedApps, handleVoiceText, speak]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") {
        void refreshAuth();
        if (nativeAndroidAvailable) {
          setNotificationAccess(nativeSindhu.hasNotificationAccess());
          setListeningActive(nativeSindhu.getStatus()?.isListening ?? false);
        }
      }
    });
    return () => subscription.remove();
  }, [refreshAuth]);

  useEffect(() => {
    if (!settingsLoaded) return;
    nativeSindhu.setAllowedPackages(allowedApps);
    void writePreference(PREF_KEYS.allowlist, JSON.stringify(allowedApps));
  }, [allowedApps, settingsLoaded]);

  useEffect(() => {
    if (!settingsLoaded) return;
    nativeSindhu.setNotificationReadAloud(
      readNotificationsAloud,
      readNotificationsWhileLocked,
      language === "ta" ? "ta-IN" : "en-IN",
    );
    void writePreference(PREF_KEYS.readNotificationsAloud, String(readNotificationsAloud));
    void writePreference(PREF_KEYS.readWhileLocked, String(readNotificationsWhileLocked));
  }, [language, readNotificationsAloud, readNotificationsWhileLocked, settingsLoaded]);

  const signedIn = auth.isAuthenticated;
  const busy = auth.loading || assistant.isBusy;
  const safetyCopy = useMemo(
    () => (pendingCommand ? commandCopy(pendingCommand) : null),
    [pendingCommand],
  );

  const handleSend = useCallback(async () => {
    const text = draft.trim();
    if (!text || assistant.isBusy) return;
    const command = await submitText(text);
    if (command) setPendingCommand(command);
  }, [assistant.isBusy, draft, submitText]);

  const handleQuickQuestion = useCallback(
    async (text: string) => {
      if (!signedIn) {
        setAssistantError("Sign in to use Sindhu's AI and voice services.");
        return;
      }
      const command = await submitText(text);
      if (command) setPendingCommand(command);
    },
    [setAssistantError, signedIn, submitText],
  );

  const toggleEmergencyPhraseDetection = useCallback(
    (enabled: boolean) => {
      if (!settingsLoaded) return;
      if (enabled && !emergencyPhrase.trim()) {
        setAssistantError("Add an emergency phrase before enabling phrase detection.");
        return;
      }
      setEmergencyPhraseEnabled(enabled);
      void writePreference(PREF_KEYS.emergencyPhraseEnabled, String(enabled));
      if (listeningActive && nativeAndroidAvailable) {
        void nativeSindhu.stopListening().catch(() => undefined);
        setListeningActive(false);
        setNativeStatusText("Listening stopped so the safety setting can take effect. Start a new session when ready.");
      }
    },
    [emergencyPhrase, listeningActive, setAssistantError, setEmergencyPhraseEnabled, settingsLoaded],
  );

  const startBackgroundListening = useCallback(async () => {
    if (!settingsLoaded) {
      setNativeStatusText("Safety settings are still loading. Please try again in a moment.");
      return;
    }
    if (!nativeAndroidAvailable) {
      setNativeStatusText("Background listening requires a custom Android build with the SindhuVoice module.");
      return;
    }
    try {
      const mic = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO, {
        title: "Allow Sindhu to listen",
        message: "Microphone access is used only while you start a visible listening session.",
        buttonPositive: "Allow",
        buttonNegative: "Not now",
      });
      if (mic !== PermissionsAndroid.RESULTS.GRANTED) {
        setNativeStatusText("Microphone permission was not granted.");
        return;
      }
      if (Number(Platform.Version) >= 33) {
        const notificationPermission = await PermissionsAndroid.request(
          "android.permission.POST_NOTIFICATIONS" as never,
          {
            title: "Show Sindhu's listening status",
            message: "Android keeps a visible notification with a Stop control while listening is active.",
            buttonPositive: "Allow",
            buttonNegative: "Not now",
          } as never,
        );
        if (notificationPermission !== PermissionsAndroid.RESULTS.GRANTED) {
          setNativeStatusText("Notification permission is required for the visible listening control.");
          return;
        }
      }
      const started = await nativeSindhu.startListening(
        language,
        emergencyPhraseEnabled ? emergencyPhrase : null,
      );
      setListeningActive(started);
      setNativeStatusText(started ? "Listening with the selected language." : "Android could not start listening. Check permissions and retry.");
    } catch (cause) {
      setNativeStatusText(cause instanceof Error ? cause.message : "Could not start the Android listener.");
    }
  }, [emergencyPhrase, emergencyPhraseEnabled, language, settingsLoaded]);

  const stopBackgroundListening = useCallback(async () => {
    try {
      await nativeSindhu.stopListening();
      setListeningActive(false);
      setNativeStatusText("Background listening stopped.");
    } catch {
      setNativeStatusText("Could not stop listening from the app. Use the notification Stop action.");
    }
  }, []);

  const startTapRecording = useCallback(async () => {
    if (listeningActive) {
      setNativeStatusText("Stop background listening before using tap-to-speak.");
      return;
    }
    await startRecording(signedIn);
  }, [listeningActive, signedIn, startRecording]);

  const stopTapRecording = useCallback(async () => {
    const transcript = await finishRecording(signedIn);
    if (transcript) setNativeStatusText("Transcript ready. Review or edit it, then tap Send.");
  }, [finishRecording, signedIn]);

  const toggleTapRecording = useCallback(async () => {
    if (assistant.isRecording) await stopTapRecording();
    else await startTapRecording();
  }, [assistant.isRecording, startTapRecording, stopTapRecording]);

  const enableNotificationAccess = useCallback(async () => {
    if (!nativeAndroidAvailable) {
      setNativeStatusText("Notification access is available only in the custom Android build.");
      return;
    }
    try {
      await nativeSindhu.openNotificationAccessSettings();
      setNativeStatusText("In Android Settings, enable Sindhu notification access, then return here.");
    } catch {
      setNativeStatusText("Could not open Android notification settings.");
    }
  }, []);

  const toggleAllowedApp = useCallback((packageName: string) => {
    setAllowedApps((current) =>
      current.includes(packageName)
        ? current.filter((item) => item !== packageName)
        : [...current, packageName],
    );
  }, []);

  const openExternal = useCallback(async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      setNativeStatusText("That app or link could not be opened on this device.");
    }
  }, []);

  const shareSafetyLocation = useCallback(async () => {
    if (!allowEmergencyLocation) {
      setNativeStatusText("Turn on location sharing in Safety settings first.");
      return;
    }
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setNativeStatusText("Location access was not granted.");
        return;
      }
      const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const mapLink = `https://maps.google.com/?q=${current.coords.latitude},${current.coords.longitude}`;
      const body = encodeURIComponent(`My location: ${mapLink}`);
      const smsUrl = emergencyNumber.trim()
        ? `sms:${emergencyNumber.trim()}?body=${body}`
        : `sms:?body=${body}`;
      await Linking.openURL(smsUrl);
    } catch {
      setNativeStatusText("Location could not be prepared. Check device location and try again.");
    }
  }, [allowEmergencyLocation, emergencyNumber]);

  const confirmPendingCommand = useCallback(async () => {
    const command = pendingCommand;
    if (!command) return;
    setPendingCommand(null);
    switch (command.kind) {
      case "call":
        await openExternal(`tel:${command.number}`);
        break;
      case "navigate": {
        let origin = "";
        try {
          const permission = await Location.requestForegroundPermissionsAsync();
          if (permission.granted) {
            const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
            origin = `&origin=${position.coords.latitude},${position.coords.longitude}`;
          }
        } catch {
          // A destination-only Maps handoff remains useful when location is unavailable.
        }
        await openExternal(
          `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(command.destination)}${origin}`,
        );
        break;
      }
      case "camera": {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setNativeStatusText("Camera permission was not granted.");
          break;
        }
        const result = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.85 });
        if (!result.canceled && result.assets[0]?.uri) setLastPhotoUri(result.assets[0].uri);
        break;
      }
      case "whatsapp-draft":
        await openExternal(`https://wa.me/?text=${encodeURIComponent(command.message)}`);
        break;
      case "youtube-search":
        await openExternal(`https://www.youtube.com/results?search_query=${encodeURIComponent(command.query)}`);
        break;
      case "media-control": {
        const accepted = await nativeSindhu.controlMedia(command.action);
        setNativeStatusText(
          accepted
            ? "The active media session accepted the control."
            : "No authorized active media session exposed that control.",
        );
        break;
      }
      case "notification-settings":
        await enableNotificationAccess();
        break;
      case "emergency":
        setPendingCommand({ kind: "emergency" });
        break;
      default:
        break;
    }
  }, [enableNotificationAccess, openExternal, pendingCommand]);

  const cancelPendingCommand = useCallback(() => setPendingCommand(null), []);

  const handleNotificationReply = useCallback(async (notification: NotificationEvent) => {
    const text = notificationReply.trim();
    if (!text || !notification.hasReply) return;
    const sent = await nativeSindhu.replyToNotification(notification.key, text);
    setNativeStatusText(sent ? "Reply handed to the source app." : "That notification no longer offers a reply action.");
    setNotificationReply("");
  }, [notificationReply]);

  const signIn = useCallback(async () => {
    setSignInBusy(true);
    try {
      await startOAuthLogin();
    } catch {
      setAssistantError("Sign-in could not be opened. Check the app's OAuth configuration.");
      setSignInBusy(false);
    }
  }, [setAssistantError]);

  const emergencyMode = pendingCommand?.kind === "emergency";

  return (
    <ScreenContainer
      edges={["top", "left", "right"]}
      style={styles.safeArea}
      containerClassName="bg-[#F5F3EC]"
      safeAreaClassName="bg-[#F5F3EC]"
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <View style={styles.brandMark} accessibilityLabel="Sindhu river mark">
              <Svg width={31} height={31} viewBox="0 0 40 40">
                <Path d="M7 12c7-8 19-7 25 0 5 6 2 13-5 14-6 1-13-3-15 2-2 5 5 8 12 5" fill="none" stroke={COLORS.teal} strokeWidth={3.4} strokeLinecap="round" />
                <Path d="M7 20c3-3 6-3 9-1m10 12c2 0 4-1 6-3" fill="none" stroke={COLORS.ink} strokeWidth={2.1} strokeLinecap="round" />
                <Circle cx={32} cy={8} r={2.4} fill={COLORS.ink} />
              </Svg>
            </View>
            <View>
              <Text style={styles.brandName}>SINDHU</Text>
              <Text style={styles.brandSubtitle}>TAMIL · ENGLISH COMPANION</Text>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open voice and safety settings"
            onPress={() => setSafetySettingsOpen((value) => !value)}
            style={styles.settingsButton}
          >
            <Feather name="sliders" size={18} color={COLORS.ink} />
          </Pressable>
        </View>

        <View style={styles.heroRow}>
          <View style={styles.heroTextBlock}>
            <Text style={styles.eyebrow}>A calmer way to ask</Text>
            <Text style={styles.heroTitle}>
              {assistant.language === "ta" ? "கேளுங்கள்." : "Speak naturally."}
            </Text>
            <Text style={styles.heroSubTitle}>
              {assistant.language === "ta"
                ? "தமிழிலும் English-லும் — ஒரு குரல் மட்டும் போதும்."
                : "Your questions, quick actions and safety controls — voice first."}
            </Text>
          </View>
          <View style={[styles.listeningPill, listeningActive && styles.listeningPillOn]}>
            <View style={[styles.statusDot, listeningActive && styles.statusDotOn]} />
            <Text style={styles.listeningText}>{listeningActive ? "LISTENING" : "READY"}</Text>
          </View>
        </View>

        <View style={styles.languageRow} accessibilityRole="tablist">
          {(["ta", "en"] as const).map((option) => (
            <Pressable
              key={option}
              accessibilityRole="tab"
              accessibilityState={{ selected: assistant.language === option }}
              onPress={() => assistant.setLanguage(option)}
              style={[styles.languageChip, assistant.language === option && styles.languageChipActive]}
            >
              <Text style={[styles.languageChipText, assistant.language === option && styles.languageChipTextActive]}>
                {option === "ta" ? "தமிழ்" : "English"}
              </Text>
            </Pressable>
          ))}
          <View style={styles.languageNote}>
            <Feather name="volume-2" size={14} color={COLORS.muted} />
            <Text style={styles.languageNoteText}>{assistant.readAloud ? "Spoken replies on" : "Text replies"}</Text>
          </View>
        </View>

        {!signedIn && !auth.loading && (
          <View style={styles.signInCard}>
            <View style={styles.signInIcon}><Feather name="lock" size={18} color={COLORS.teal} /></View>
            <View style={styles.signInCopy}>
              <Text style={styles.cardTitle}>Sign in to ask Sindhu</Text>
              <Text style={styles.cardDescription}>AI and voice services use your protected project session. Your provider keys never enter the app.</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={() => void signIn()} disabled={signInBusy} style={styles.signInButton}>
              {signInBusy ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.signInButtonText}>Sign in</Text>}
            </Pressable>
          </View>
        )}

        <View style={styles.voiceCard}>
          <View style={styles.voiceCardTop}>
            <View>
              <Text style={styles.sectionLabel}>VOICE SESSION</Text>
              <Text style={styles.voiceCardTitle}>{listeningActive ? "Listening is on" : "Talk to Sindhu"}</Text>
            </View>
            <View style={[styles.waveCircle, listeningActive && styles.waveCircleOn]}>
              <Feather name={listeningActive ? "radio" : "activity"} size={17} color={listeningActive ? COLORS.teal : COLORS.muted} />
            </View>
          </View>
          <Text style={styles.voiceDescription}>
            {listeningActive
              ? "An Android foreground notification is visible. Tap Stop any time."
              : "Record up to 24 seconds. On Stop, audio is sent for transcription; review or edit the transcript before sending it to AI."}
          </Text>
          <View style={styles.voiceActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={assistant.isRecording ? "Stop recording" : "Tap to speak"}
              onPress={() => void toggleTapRecording()}
              disabled={busy || !signedIn}
              style={[styles.primaryVoiceButton, (busy || !signedIn) && styles.disabledButton]}
            >
              <Feather name={assistant.isRecording ? "square" : "mic"} size={18} color="#FFFFFF" />
              <Text style={styles.primaryVoiceButtonText}>
                {assistant.isRecording ? `Stop · ${assistant.recordingSeconds}s` : "Tap to speak"}
              </Text>
            </Pressable>
            {nativeAndroidAvailable && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={listeningActive ? "Stop background listening" : "Start background listening"}
                onPress={() => void (listeningActive ? stopBackgroundListening() : startBackgroundListening())}
                disabled={!settingsLoaded && !listeningActive}
                style={[styles.secondaryVoiceButton, listeningActive && styles.secondaryVoiceButtonOn, !settingsLoaded && !listeningActive && styles.disabledOutlineButton]}
              >
                <Feather name={listeningActive ? "mic-off" : "headphones"} size={17} color={listeningActive ? COLORS.coral : COLORS.teal} />
                <Text style={[styles.secondaryVoiceText, listeningActive && styles.stopText]}>
                  {listeningActive ? "Stop listening" : "Background"}
                </Text>
              </Pressable>
            )}
          </View>
          {!nativeAndroidAvailable && (
            <Text style={styles.nativeNote}>Background listening appears in a custom Android build. Web Preview and Expo Go demonstrate the tap-to-speak flow.</Text>
          )}
          {(assistant.status === "thinking" || assistant.status === "transcribing" || auth.loading) && (
            <View style={styles.progressRow}>
              <ActivityIndicator size="small" color={COLORS.teal} />
              <Text style={styles.progressText}>
                {auth.loading ? "Checking sign-in…" : assistant.status === "transcribing" ? "Transcribing your voice…" : "Sindhu is thinking…"}
              </Text>
            </View>
          )}
          {!!assistant.error && <Text accessibilityRole="alert" style={styles.errorText}>{assistant.error}</Text>}
          {!!nativeStatusText && <Text style={styles.statusText}>{nativeStatusText}</Text>}
        </View>

        {assistant.messages.length === 0 ? (
          <View style={styles.promptSection}>
            <View style={styles.sectionHeadingRow}>
              <Text style={styles.sectionLabel}>A FEW PLACES TO BEGIN</Text>
              <Text style={styles.sectionHint}>Tap to ask</Text>
            </View>
            <View style={styles.suggestionList}>
              {(assistant.language === "ta"
                ? ["குவாண்டம் entanglement எளிமையாக விளக்கவும்", "சென்னையில் மழை பெய்யுமா?", "தமிழில் ஒரு நல்ல புத்தகத்தை பரிந்துரைக்கவும்"]
                : ["Explain quantum entanglement simply", "Find a route to the nearest café", "Suggest a thoughtful book in Tamil"]
              ).map((prompt) => (
                <Pressable key={prompt} accessibilityRole="button" onPress={() => void handleQuickQuestion(prompt)} style={styles.suggestionCard}>
                  <Text style={styles.suggestionText}>{prompt}</Text>
                  <Feather name="arrow-up-right" size={16} color={COLORS.teal} />
                </Pressable>
              ))}
            </View>
          </View>
        ) : (
          <View style={styles.conversationSection}>
            <View style={styles.sectionHeadingRow}>
              <Text style={styles.sectionLabel}>RECENT CONVERSATION</Text>
              <Pressable onPress={() => assistant.setError("")} accessibilityRole="button">
                <Text style={styles.sectionHint}>Private to this session</Text>
              </Pressable>
            </View>
            {assistant.messages.slice(-6).map((message) => <MessageBubble key={message.id} message={message} />)}
            {assistant.isBusy && (
              <View style={styles.assistantBubble}><ActivityIndicator size="small" color={COLORS.teal} /><Text style={styles.bubbleText}>Thinking…</Text></View>
            )}
          </View>
        )}

        {pendingCommand && safetyCopy && (
          <View style={[styles.actionCard, emergencyMode && styles.emergencyCard]}>
            <View style={styles.actionCardHeader}>
              <View style={[styles.actionIcon, emergencyMode && styles.emergencyIcon]}>
                <Feather name={emergencyMode ? "shield" : "corner-up-right"} size={17} color={emergencyMode ? COLORS.coral : COLORS.teal} />
              </View>
              <View style={styles.actionCopy}>
                <Text style={styles.cardTitle}>{safetyCopy.title}</Text>
                <Text style={styles.cardDescription}>{safetyCopy.detail}</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Cancel action" onPress={cancelPendingCommand} style={styles.closeButton}>
                <Feather name="x" size={18} color={COLORS.muted} />
              </Pressable>
            </View>
            {emergencyMode ? (
              <View style={styles.emergencyActions}>
                <TextInput
                  value={emergencyNumber}
                  onChangeText={(value) => {
                    setEmergencyNumber(value);
                    void writePreference(PREF_KEYS.emergencyNumber, value);
                  }}
                  keyboardType="phone-pad"
                  placeholder="Emergency contact number (optional)"
                  placeholderTextColor="#899999"
                  style={styles.emergencyInput}
                  accessibilityLabel="Optional emergency contact number"
                />
                <View style={styles.inlineActions}>
                  <Pressable accessibilityRole="button" onPress={() => void shareSafetyLocation()} style={styles.outlineActionButton}>
                    <Feather name="map-pin" size={15} color={COLORS.teal} />
                    <Text style={styles.outlineActionText}>Prepare location share</Text>
                  </Pressable>
                  {emergencyNumber.trim().length >= 5 && (
                    <Pressable accessibilityRole="button" onPress={() => void openExternal(`tel:${emergencyNumber.trim()}`)} style={styles.dangerActionButton}>
                      <Feather name="phone" size={15} color="#FFFFFF" />
                      <Text style={styles.dangerActionText}>Open dialer</Text>
                    </Pressable>
                  )}
                </View>
                <Text style={styles.safetyFootnote}>No call or message is sent automatically. The system dialer or messaging app asks you to confirm.</Text>
              </View>
            ) : (
              <View style={styles.inlineActions}>
                <Pressable accessibilityRole="button" onPress={cancelPendingCommand} style={styles.outlineActionButton}>
                  <Text style={styles.outlineActionText}>Not now</Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => void confirmPendingCommand()} style={styles.confirmActionButton}>
                  <Text style={styles.confirmActionText}>Continue</Text>
                  <Feather name="arrow-right" size={15} color="#FFFFFF" />
                </Pressable>
              </View>
            )}
          </View>
        )}

        {!!lastPhotoUri && (
          <View style={styles.photoCard}>
            <Image source={{ uri: lastPhotoUri }} style={styles.photoPreview} accessibilityLabel="Photo captured by Sindhu" />
            <View style={styles.photoCaption}><Feather name="camera" size={14} color={COLORS.teal} /><Text style={styles.sectionHint}>Photo stays on this device unless you share it.</Text></View>
          </View>
        )}

        {notifications.length > 0 && (
          <View style={styles.notificationSection}>
            <View style={styles.sectionHeadingRow}>
              <Text style={styles.sectionLabel}>ALLOWED NOTIFICATION</Text>
              <Text style={styles.sectionHint}>In-memory only</Text>
            </View>
            {notifications.slice(0, 1).map((notification) => (
              <View key={notification.key} style={styles.notificationCard}>
                <Text style={styles.notificationSource}>{notification.packageName}</Text>
                {!!notification.title && <Text style={styles.notificationTitle}>{notification.title}</Text>}
                {!!notification.text && <Text style={styles.notificationBody}>{notification.text}</Text>}
                {notification.hasReply && (
                  <View style={styles.replyRow}>
                    <TextInput value={notificationReply} onChangeText={setNotificationReply} placeholder="Reply through the source app…" placeholderTextColor="#899999" style={styles.replyInput} />
                    <Pressable accessibilityRole="button" onPress={() => void handleNotificationReply(notification)} style={styles.replyButton}>
                      <Feather name="send" size={15} color="#FFFFFF" />
                    </Pressable>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}

        {safetySettingsOpen && (
          <View style={styles.settingsCard}>
            <View style={styles.sectionHeadingRow}>
              <Text style={styles.sectionLabel}>VOICE & SAFETY SETTINGS</Text>
              <Pressable onPress={() => setSafetySettingsOpen(false)} accessibilityRole="button" accessibilityLabel="Close settings">
                <Feather name="x" size={18} color={COLORS.muted} />
              </Pressable>
            </View>
            <SettingRow title="Speak answers aloud" detail="Uses the voice installed on this device; Tamil voice availability varies by engine." value={assistant.readAloud} onChange={assistant.setReadAloud} />
            <SettingRow
              title="Enable emergency phrase detection"
              detail="Off by default. Only checked during an active listening session; changing it stops that session."
              value={emergencyPhraseEnabled}
              onChange={toggleEmergencyPhraseDetection}
            />
            <Text style={styles.inputLabel}>Emergency phrase · active listening only</Text>
            <Text style={styles.settingsDescription}>Changes to the phrase apply the next time you start listening; stop and restart an active session.</Text>
            <TextInput
              value={assistant.emergencyPhrase}
              onChangeText={(value) => {
                assistant.setEmergencyPhrase(value);
                void writePreference(PREF_KEYS.phrase, value);
              }}
              placeholder="சிந்து பாதுகாப்பு சொல்"
              placeholderTextColor="#899999"
              style={styles.settingsInput}
              accessibilityLabel="User-configured emergency phrase"
              maxLength={100}
              editable={settingsLoaded}
            />
            <Text style={styles.inputLabel}>Emergency contact · optional</Text>
            <TextInput
              value={emergencyNumber}
              onChangeText={(value) => {
                setEmergencyNumber(value);
                void writePreference(PREF_KEYS.emergencyNumber, value);
              }}
              keyboardType="phone-pad"
              placeholder="Phone number"
              placeholderTextColor="#899999"
              style={styles.settingsInput}
              accessibilityLabel="Optional emergency contact number"
            />
            <SettingRow
              title="Allow location sharing in safety flow"
              detail="Location is fetched only after permission and your tap; it opens a draft for review."
              value={allowEmergencyLocation}
              onChange={(value) => {
                setAllowEmergencyLocation(value);
                void writePreference(PREF_KEYS.allowLocation, String(value));
              }}
            />
            <View style={styles.settingsDivider} />
            <Text style={styles.inputLabel}>Notification access · optional and device-only</Text>
            <Text style={styles.settingsDescription}>Sindhu can read only exposed notification text from apps you select below. Android access must be enabled in system settings. Optional read-aloud uses on-device speech; content is not sent to AI.</Text>
            <Pressable onPress={() => void enableNotificationAccess()} style={styles.notificationAccessButton} accessibilityRole="button">
              <Feather name="bell" size={15} color={COLORS.teal} />
              <Text style={styles.notificationAccessText}>{notificationAccess ? "Manage Android notification access" : "Open Android notification access"}</Text>
            </Pressable>
            <SettingRow title="Read allowed notifications aloud" detail="Uses on-device speech for allowlisted notifications while notification access is enabled." value={readNotificationsAloud} onChange={setReadNotificationsAloud} />
            <SettingRow title="Allow read-aloud while locked" detail="Off by default; enable only if you are comfortable hearing private notification text aloud." value={readNotificationsWhileLocked} onChange={setReadNotificationsWhileLocked} />
            {APP_OPTIONS.map((item) => (
              <Pressable key={item.packageName} onPress={() => toggleAllowedApp(item.packageName)} style={styles.appAllowRow} accessibilityRole="checkbox" accessibilityState={{ checked: allowedApps.includes(item.packageName) }}>
                <Feather name={allowedApps.includes(item.packageName) ? "check-square" : "square"} size={17} color={allowedApps.includes(item.packageName) ? COLORS.teal : COLORS.muted} />
                <Text style={styles.appAllowText}>{item.label}</Text>
                <Text style={styles.packageText}>{item.packageName}</Text>
              </Pressable>
            ))}
            {Platform.OS === "web" && <Text style={styles.nativeNote}>Notification access, app allowlisting and background listening require the custom Android build.</Text>}
          </View>
        )}

        <View style={styles.composerCard}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={assistant.language === "ta" ? "அல்லது இங்கே தட்டச்சு செய்யுங்கள்…" : "Or type a question here…"}
            placeholderTextColor="#899999"
            style={styles.composerInput}
            multiline
            maxLength={4_000}
            accessibilityLabel="Type a question for Sindhu"
            onSubmitEditing={() => void handleSend()}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send question"
            disabled={!draft.trim() || busy || !signedIn}
            onPress={() => void handleSend()}
            style={[styles.sendButton, (!draft.trim() || busy || !signedIn) && styles.sendButtonDisabled]}
          >
            <Feather name="arrow-up" size={18} color="#FFFFFF" />
          </Pressable>
        </View>

        <View style={styles.footerRow}>
          <Feather name="shield" size={13} color={COLORS.muted} />
          <Text style={styles.footerText}>Voice recordings are sent to the signed-in speech service; allowlisted notification text stays on this device.</Text>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

function MessageBubble({ message }: { message: { role: "user" | "assistant"; text: string } }) {
  const isUser = message.role === "user";
  return (
    <View style={[styles.messageRow, isUser && styles.messageRowUser]}>
      {!isUser && <View style={styles.messageMark}><Text style={styles.messageMarkText}>S</Text></View>}
      <View style={[styles.messageBubble, isUser ? styles.userBubble : styles.assistantBubble]}>
        <Text selectable style={[styles.bubbleText, isUser && styles.userBubbleText]}>{message.text}</Text>
      </View>
    </View>
  );
}

function SettingRow({
  title,
  detail,
  value,
  onChange,
}: {
  title: string;
  detail: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.settingRow}>
      <View style={styles.settingCopy}>
        <Text style={styles.settingTitle}>{title}</Text>
        <Text style={styles.settingDetail}>{detail}</Text>
      </View>
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: value }}
        accessibilityLabel={title}
        onPress={() => onChange(!value)}
        style={[styles.switchTrack, value && styles.switchTrackOn]}
      >
        <View style={[styles.switchThumb, value && styles.switchThumbOn]} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: COLORS.paper },
  scrollContent: { width: "100%", maxWidth: 560, alignSelf: "center", paddingHorizontal: 20, paddingTop: 10, paddingBottom: 44, gap: 20 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandMark: { width: 42, height: 42, backgroundColor: COLORS.tealWash, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  brandName: { fontFamily: "serif", fontSize: 18, letterSpacing: 2.2, color: COLORS.ink, fontWeight: "700" },
  brandSubtitle: { fontSize: 9, color: COLORS.muted, letterSpacing: 1.35, marginTop: 2, fontWeight: "700" },
  settingsButton: { width: 40, height: 40, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF" },
  heroRow: { marginTop: 6, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 10 },
  heroTextBlock: { flex: 1 },
  eyebrow: { color: COLORS.teal, fontWeight: "700", fontSize: 11, letterSpacing: 1.4, textTransform: "uppercase" },
  heroTitle: { color: COLORS.ink, fontWeight: "700", fontSize: 34, letterSpacing: -0.9, marginTop: 5 },
  heroSubTitle: { color: COLORS.muted, fontSize: 14, lineHeight: 21, marginTop: 4, maxWidth: 350 },
  listeningPill: { borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20, flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#FBFCFA", marginTop: 9 },
  listeningPillOn: { backgroundColor: COLORS.tealWash, borderColor: "#C3E0D7" },
  statusDot: { width: 7, height: 7, borderRadius: 7, backgroundColor: "#A5B5AE" },
  statusDotOn: { backgroundColor: COLORS.teal },
  listeningText: { color: COLORS.muted, fontWeight: "800", fontSize: 9, letterSpacing: 1 },
  languageRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: -2 },
  languageChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, backgroundColor: "#EAECE6", borderWidth: 1, borderColor: "transparent" },
  languageChipActive: { backgroundColor: COLORS.ink },
  languageChipText: { color: COLORS.muted, fontSize: 12, fontWeight: "700" },
  languageChipTextActive: { color: "#FFFFFF" },
  languageNote: { flexDirection: "row", alignItems: "center", gap: 5, marginLeft: "auto" },
  languageNoteText: { color: COLORS.muted, fontSize: 11 },
  signInCard: { flexDirection: "row", alignItems: "center", gap: 11, borderRadius: 18, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: COLORS.border, padding: 14 },
  signInIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: COLORS.tealWash, alignItems: "center", justifyContent: "center" },
  signInCopy: { flex: 1 },
  cardTitle: { color: COLORS.ink, fontSize: 14, fontWeight: "700" },
  cardDescription: { color: COLORS.muted, fontSize: 12, lineHeight: 17, marginTop: 3 },
  signInButton: { backgroundColor: COLORS.ink, borderRadius: 12, minWidth: 66, minHeight: 36, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 },
  signInButtonText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  voiceCard: { padding: 18, backgroundColor: COLORS.surface, borderRadius: 23, borderWidth: 1, borderColor: COLORS.border, shadowColor: "#173B39", shadowOpacity: 0.04, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 1 },
  voiceCardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionLabel: { color: COLORS.muted, fontSize: 10, fontWeight: "800", letterSpacing: 1.4 },
  voiceCardTitle: { fontSize: 19, color: COLORS.ink, fontWeight: "700", marginTop: 4 },
  waveCircle: { width: 37, height: 37, borderRadius: 19, backgroundColor: "#F0F2EE", alignItems: "center", justifyContent: "center" },
  waveCircleOn: { backgroundColor: COLORS.tealWash },
  voiceDescription: { color: COLORS.muted, fontSize: 13, lineHeight: 19, marginTop: 8, maxWidth: 390 },
  voiceActions: { flexDirection: "row", gap: 9, marginTop: 15 },
  primaryVoiceButton: { flex: 1, minHeight: 48, borderRadius: 15, backgroundColor: COLORS.teal, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 9 },
  primaryVoiceButtonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  secondaryVoiceButton: { minHeight: 48, borderRadius: 15, borderWidth: 1, borderColor: "#BDDBD1", backgroundColor: "#F4FAF7", paddingHorizontal: 14, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 7 },
  secondaryVoiceButtonOn: { backgroundColor: COLORS.coralWash, borderColor: "#EBC8C1" },
  secondaryVoiceText: { color: COLORS.teal, fontSize: 12, fontWeight: "700" },
  stopText: { color: COLORS.coral },
  disabledButton: { opacity: 0.5 },
  disabledOutlineButton: { opacity: 0.45 },
  nativeNote: { color: COLORS.muted, fontSize: 11, lineHeight: 17, marginTop: 11 },
  progressRow: { flexDirection: "row", gap: 8, alignItems: "center", marginTop: 13 },
  progressText: { color: COLORS.muted, fontSize: 12 },
  errorText: { color: COLORS.coral, fontSize: 12, lineHeight: 18, marginTop: 10 },
  statusText: { color: COLORS.teal, fontSize: 12, lineHeight: 18, marginTop: 10 },
  promptSection: { gap: 10 },
  sectionHeadingRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionHint: { color: COLORS.muted, fontSize: 11 },
  suggestionList: { gap: 8 },
  suggestionCard: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderRadius: 15, paddingVertical: 13, paddingHorizontal: 14, backgroundColor: "#ECEFE8", borderWidth: 1, borderColor: "#E2E8E0" },
  suggestionText: { flex: 1, color: COLORS.ink, fontSize: 13, fontWeight: "600", lineHeight: 19, paddingRight: 12 },
  conversationSection: { gap: 10 },
  messageRow: { flexDirection: "row", alignItems: "flex-end", gap: 7, maxWidth: "93%" },
  messageRowUser: { alignSelf: "flex-end", justifyContent: "flex-end" },
  messageMark: { width: 24, height: 24, borderRadius: 9, backgroundColor: COLORS.tealWash, alignItems: "center", justifyContent: "center" },
  messageMarkText: { color: COLORS.teal, fontWeight: "800", fontSize: 12 },
  messageBubble: { borderRadius: 17, paddingVertical: 11, paddingHorizontal: 13, maxWidth: "100%" },
  userBubble: { backgroundColor: COLORS.ink, borderBottomRightRadius: 5 },
  assistantBubble: { alignSelf: "flex-start", flexDirection: "row", gap: 8, alignItems: "center", backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: COLORS.border, borderBottomLeftRadius: 5 },
  bubbleText: { color: COLORS.ink, fontSize: 14, lineHeight: 21 },
  userBubbleText: { color: "#FFFFFF" },
  actionCard: { padding: 15, borderRadius: 19, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: COLORS.border, gap: 13 },
  emergencyCard: { backgroundColor: "#FFF9F7", borderColor: "#ECC7C1" },
  actionCardHeader: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  actionIcon: { width: 34, height: 34, borderRadius: 12, backgroundColor: COLORS.tealWash, alignItems: "center", justifyContent: "center" },
  emergencyIcon: { backgroundColor: COLORS.coralWash },
  actionCopy: { flex: 1, paddingTop: 1 },
  closeButton: { padding: 3 },
  inlineActions: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  outlineActionButton: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, minHeight: 41, paddingHorizontal: 12, flexDirection: "row", gap: 7, alignItems: "center", justifyContent: "center" },
  outlineActionText: { color: COLORS.ink, fontSize: 12, fontWeight: "700" },
  confirmActionButton: { flex: 1, minHeight: 41, paddingHorizontal: 13, borderRadius: 12, backgroundColor: COLORS.teal, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 },
  confirmActionText: { color: "#FFFFFF", fontWeight: "700", fontSize: 12 },
  emergencyActions: { gap: 9 },
  emergencyInput: { minHeight: 43, borderRadius: 12, borderWidth: 1, borderColor: "#E9D9D4", paddingHorizontal: 12, color: COLORS.ink, fontSize: 13, backgroundColor: "#FFFFFF" },
  dangerActionButton: { minHeight: 41, paddingHorizontal: 13, borderRadius: 12, backgroundColor: COLORS.coral, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 },
  dangerActionText: { color: "#FFFFFF", fontWeight: "700", fontSize: 12 },
  safetyFootnote: { color: COLORS.muted, fontSize: 11, lineHeight: 16 },
  photoCard: { backgroundColor: "#FFFFFF", borderRadius: 17, borderWidth: 1, borderColor: COLORS.border, padding: 9, gap: 8 },
  photoPreview: { width: "100%", height: 210, borderRadius: 12, backgroundColor: "#E3EAE5" },
  photoCaption: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 4, paddingBottom: 2 },
  notificationSection: { gap: 9 },
  notificationCard: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: COLORS.border, borderRadius: 16, padding: 13, gap: 5 },
  notificationSource: { color: COLORS.teal, fontSize: 9, fontWeight: "800", letterSpacing: 1.2, textTransform: "uppercase" },
  notificationTitle: { color: COLORS.ink, fontWeight: "700", fontSize: 14 },
  notificationBody: { color: COLORS.muted, fontSize: 13, lineHeight: 19 },
  replyRow: { flexDirection: "row", gap: 7, marginTop: 7 },
  replyInput: { flex: 1, height: 41, paddingHorizontal: 10, borderRadius: 11, borderWidth: 1, borderColor: COLORS.border, color: COLORS.ink, fontSize: 12 },
  replyButton: { width: 41, height: 41, borderRadius: 12, backgroundColor: COLORS.teal, alignItems: "center", justifyContent: "center" },
  settingsCard: { backgroundColor: "#FFFFFF", borderRadius: 20, borderWidth: 1, borderColor: COLORS.border, padding: 15, gap: 13 },
  settingRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  settingCopy: { flex: 1 },
  settingTitle: { color: COLORS.ink, fontWeight: "700", fontSize: 12 },
  settingDetail: { color: COLORS.muted, fontSize: 10, lineHeight: 15, marginTop: 3 },
  switchTrack: { width: 42, height: 25, borderRadius: 16, backgroundColor: "#DCE4DE", justifyContent: "center", paddingHorizontal: 3 },
  switchTrackOn: { backgroundColor: "#A8D5C7" },
  switchThumb: { width: 19, height: 19, borderRadius: 12, backgroundColor: "#FFFFFF", shadowColor: "#000000", shadowOpacity: 0.1, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  switchThumbOn: { alignSelf: "flex-end", backgroundColor: COLORS.teal },
  inputLabel: { color: COLORS.ink, fontSize: 11, fontWeight: "700", marginBottom: -7 },
  settingsInput: { height: 42, borderRadius: 11, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 11, color: COLORS.ink, fontSize: 12, backgroundColor: "#FCFDFB" },
  settingsDescription: { color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: -6 },
  settingsDivider: { height: 1, backgroundColor: COLORS.border },
  notificationAccessButton: { minHeight: 40, borderRadius: 11, borderWidth: 1, borderColor: "#CFE3D9", backgroundColor: "#F2F8F4", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  notificationAccessText: { color: COLORS.teal, fontWeight: "700", fontSize: 11 },
  appAllowRow: { minHeight: 30, flexDirection: "row", alignItems: "center", gap: 8 },
  appAllowText: { color: COLORS.ink, fontSize: 12, fontWeight: "600" },
  packageText: { color: COLORS.muted, fontSize: 9, marginLeft: "auto" },
  composerCard: { minHeight: 54, padding: 7, paddingLeft: 14, borderRadius: 17, borderWidth: 1, borderColor: COLORS.border, backgroundColor: "#FFFFFF", flexDirection: "row", alignItems: "center", gap: 8 },
  composerInput: { flex: 1, minHeight: 38, maxHeight: 110, fontSize: 13, lineHeight: 19, color: COLORS.ink, paddingTop: 9, paddingBottom: 7, outlineStyle: "none" as never },
  sendButton: { width: 39, height: 39, borderRadius: 13, backgroundColor: COLORS.teal, alignItems: "center", justifyContent: "center" },
  sendButtonDisabled: { backgroundColor: "#A8B9B3" },
  footerRow: { flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", marginTop: -7 },
  footerText: { color: COLORS.muted, fontSize: 10, textAlign: "center" },
});

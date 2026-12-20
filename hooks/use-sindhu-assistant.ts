import { executeSindhuAction } from "@/lib/sindhu/action-dispatcher";
import { retrieveSindhuNotes } from "@/lib/sindhu/notes-storage";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import * as FileSystem from "expo-file-system/legacy";
import * as SecureStore from "expo-secure-store";
import * as Speech from "expo-speech";
import { Platform } from "react-native";
import { askSindhu, transcribeSindhu } from "@/lib/sindhu/api";
import { authorizeSindhuCommand, matchesEmergencyPhrase, routeCommand } from "@/lib/sindhu/command-router";
import { nativeSindhu, type TravelUpdateEvent } from "@/lib/sindhu/android-bridge";
import { buildTravelContext } from "@/lib/sindhu/travel-context";
import type { AssistantMessage, Language, SindhuCommand } from "@/lib/sindhu/commands";

export type AssistantStatus = "idle" | "recording" | "transcribing" | "thinking";

const MAX_RECORDING_SECONDS = 24;

export function useSindhuAssistant() {
  const [language, setLanguage] = useState<Language>("ta");
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const messagesRef = useRef<AssistantMessage[]>([]);
  const [status, setStatus] = useState<AssistantStatus>("idle");
  const [error, setError] = useState("");
  const [travelTracking, setTravelTracking] = useState(false);
  const [travelUpdate, setTravelUpdate] = useState<TravelUpdateEvent | null>(null);
  const [travelStatusText, setTravelStatusText] = useState("பயண கண்காணிப்பு தொடங்கப்படவில்லை");
  const lastSpeedAlertAt = useRef(0);
const lastTravelModeAlert = useRef<string | null>(null);
const lastTravelModeAlertAt = useRef(0);
const lastActivityRegistrationAlertAt = useRef(0);
const travelSessionStartedAt = useRef(0);
  const previousTravelSpeed = useRef<number | null>(null);
  const lastSpeedChangeAlertAt = useRef(0);
  const [draft, setDraft] = useState("");
  const [readAloud, setReadAloud] = useState(true);
  const [emergencyPhrase, setEmergencyPhrase] = useState("சிந்து பாதுகாப்பு சொல்");
  const [emergencyPhraseEnabled, setEmergencyPhraseEnabled] = useState(false);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  const [voiceSpeed, setVoiceSpeed] = useState<"slow" | "normal" | "fast">("normal");
  const [voiceStyle, setVoiceStyle] = useState<"auto" | "male" | "female">("auto");
  const [wakeWordEnabled, setWakeWordEnabled] = useState(false);
  const [shareConversationContext, setShareConversationContext] = useState(false);

  useEffect(() => {
    let active = true;
    void SecureStore.getItemAsync("sindhu.settings.v1").then(raw => {
      if (!active) return;
      if (raw) {
        try {
          const saved = JSON.parse(raw) as { language?: unknown; readAloud?: unknown; emergencyPhraseEnabled?: unknown; offlineMode?: unknown; voiceSpeed?: unknown; voiceStyle?: unknown; wakeWordEnabled?: unknown; shareConversationContext?: unknown };
          setLanguage(saved.language === "en" ? "en" : "ta");
          setReadAloud(saved.readAloud !== false);
          setEmergencyPhraseEnabled(saved.emergencyPhraseEnabled === true);
          setOfflineMode(saved.offlineMode === true);
          setVoiceSpeed(saved.voiceSpeed === "slow" || saved.voiceSpeed === "fast" ? saved.voiceSpeed : "normal");
          setVoiceStyle(saved.voiceStyle === "male" || saved.voiceStyle === "female" ? saved.voiceStyle : "auto");
          setWakeWordEnabled(saved.wakeWordEnabled === true);
          setShareConversationContext(saved.shareConversationContext === true);
        } catch { /* Keep safe defaults for a malformed local settings value. */ }
      }
      setSettingsLoaded(true);
    }).catch(() => { if (active) setSettingsLoaded(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!settingsLoaded) return;
    void SecureStore.getItemAsync("sindhu.settings.v1").then(raw => {
      let saved: Record<string, unknown> = {};
      try { saved = raw ? JSON.parse(raw) as Record<string, unknown> : {}; } catch { /* Replace malformed settings. */ }
      return SecureStore.setItemAsync("sindhu.settings.v1", JSON.stringify({ ...saved, language, readAloud, emergencyPhraseEnabled, offlineMode, voiceSpeed, voiceStyle, wakeWordEnabled, shareConversationContext }));
    }).catch(error => console.error("Could not persist Sindhu preferences:", error));
  }, [settingsLoaded, language, readAloud, emergencyPhraseEnabled, offlineMode, voiceSpeed, voiceStyle, wakeWordEnabled, shareConversationContext]);
  const voicesRef = useRef<Speech.Voice[] | null>(null);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 350);
  const stopTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishRecordingRef = useRef<(signedIn: boolean) => Promise<string | null>>(async () => null);

  const commitMessages = useCallback((next: AssistantMessage[]) => {
    messagesRef.current = next;
    setMessages(next);
  }, []);

  const appendMessage = useCallback(
    (message: AssistantMessage) => {
      commitMessages([...messagesRef.current, message]);
    },
    [commitMessages],
  );

  const speak = useCallback(
    (text: string) => {
      if (!readAloud || !text.trim()) return;
      void (async () => {
        try {
          const voices = voicesRef.current ?? (await Speech.getAvailableVoicesAsync());
          voicesRef.current = voices;
          const locale = language === "ta" ? "ta-IN" : "en-IN";
          const matchingVoices = voices.filter((voice) =>
            voice.language.replace(/_/g, "-").toLowerCase().startsWith(language),
          );
          const selectedVoice =
            (voiceStyle === "auto"
              ? (language === "ta" ? matchingVoices.find((voice) => /female|woman/i.test(voice.name)) : undefined)
              : matchingVoices.find((voice) => voiceStyle === "female" ? /female|woman/i.test(voice.name) : /male|man/i.test(voice.name))) ?? matchingVoices[0];
          const speechRate = voiceSpeed === "slow" ? 0.78 : voiceSpeed === "fast" ? 1.12 : 0.92;
          await Speech.stop();
          Speech.speak(text, {
            language: locale,
            ...(selectedVoice ? { voice: selectedVoice.identifier } : {}),
            rate: speechRate,
            pitch: 1.02,
            onError: () => setError("Text-to-speech is unavailable on this device."),
          });
        } catch {
          setError("Text-to-speech is unavailable on this device.");
        }
      })();
    },
    [language, readAloud, voiceSpeed, voiceStyle],
  );

  useEffect(() => {
    const subscription = nativeSindhu.addTravelUpdateListener((event: TravelUpdateEvent) => {
      const eventAge = Date.now() - event.timestamp;
      if (
        !Number.isFinite(event.latitude) ||
        event.latitude < -90 ||
        event.latitude > 90 ||
        !Number.isFinite(event.longitude) ||
        event.longitude < -180 ||
        event.longitude > 180 ||
        !Number.isFinite(event.speedKmh) ||
        event.speedKmh < 0 ||
        !Number.isFinite(event.accuracyMeters) ||
        event.accuracyMeters <= 0 ||
        (event.motionMagnitude !== undefined &&
          (!Number.isFinite(event.motionMagnitude) || event.motionMagnitude < 0)) ||
        (event.activityConfidence !== undefined &&
          (!Number.isFinite(event.activityConfidence) || event.activityConfidence < 0)) ||
        !Number.isFinite(event.timestamp) ||
        eventAge < -5000 ||
        eventAge > 20000
      ) return;

      const context = buildTravelContext(event);
      const gpsSpeedValid = event.gpsSpeedValid !== false;

      if (context.activityRecognitionRegistered) {
        lastActivityRegistrationAlertAt.current = 0;
      } else {
        const now = Date.now();
        if (
          now - travelSessionStartedAt.current >= 15000 &&
          now - lastActivityRegistrationAlertAt.current >= 300000
        ) {
          const warning = "Android இயக்க அடையாளப் பதிவு செயல்படவில்லை. தற்போது GPS வேகத் தரவை மாற்று ஆதாரமாகப் பயன்படுத்துகிறேன்.";

          appendMessage({ id: String(Date.now()), role: "assistant", text: warning, createdAt: Date.now(), language });
          speak(warning);
          lastActivityRegistrationAlertAt.current = now;
        }
      }

      if (
        context.confidence === "HIGH" &&
        context.travelMode !== "UNKNOWN"
      ) {
        const now = Date.now();
        const previousMode = lastTravelModeAlert.current;

        if (
          previousMode !== null &&
          previousMode !== context.travelMode &&
          now - lastTravelModeAlertAt.current >= 120000
        ) {
          const modeNames: Record<string, string> = {
            WALKING: "நடந்து செல்கிறீர்கள்",
            BICYCLE: "சைக்கிளில் செல்கிறீர்கள்",
            VEHICLE: "வாகனத்தில் செல்கிறீர்கள்",
          };

          const message = `பயண முறை மாறியிருக்கலாம். இப்போது ${modeNames[context.travelMode] || "புதிய பயண முறை"} எனக் கணிக்கப்படுகிறது.`;

          appendMessage({ id: String(Date.now()), role: "assistant", text: message, createdAt: Date.now(), language });
          speak(message);
          lastTravelModeAlertAt.current = now;
        }

        lastTravelModeAlert.current = context.travelMode;
      }
      if (context.confidence !== "HIGH" || !gpsSpeedValid) {
        previousTravelSpeed.current = null;
      }

      if (context.confidence === "HIGH" && gpsSpeedValid) {
        const previousSpeed = previousTravelSpeed.current;
        previousTravelSpeed.current = context.speedKmh;
        const speedDifference = previousSpeed === null
          ? 0
          : context.speedKmh - previousSpeed;
        const alertNow = Date.now();

        if (
          previousSpeed !== null &&
          Math.abs(speedDifference) >= 25 &&
          alertNow - lastSpeedChangeAlertAt.current >= 120000
        ) {
          lastSpeedChangeAlertAt.current = alertNow;
          const changeWarning = speedDifference > 0
            ? "கவனம்! பயண வேகம் திடீரென அதிகரித்துள்ளது. பாதுகாப்பான வேகத்தில் செல்லுங்கள்."
            : "கவனம்! பயண வேகம் திடீரென குறைந்துள்ளது. சுற்றுப்புறத்தை கவனியுங்கள்.";

          appendMessage({
            id: `speed-change-alert-${alertNow}`,
            role: "assistant",
            text: changeWarning,
            createdAt: alertNow,
            language,
          });
          speak(changeWarning);
        }
      }

      setTravelUpdate(event);
      setTravelStatusText(
        `${context.summary} • பயண முறை: ${context.travelMode} • இயக்க நிலை: ${context.movement} • வேகம்: ${context.speedKmh} km/h • GPS நம்பிக்கை: ${context.confidence} • இயக்க ஆதாரம்: ${context.activitySource} • இயக்க அடையாளம்: ${context.activityConfidence}% • Android பதிவு: ${context.activityRecognitionRegistered ? "செயலில்" : "உறுதியாகவில்லை"}`
      );

      const now = Date.now();
      if (
        context.confidence === "HIGH" &&
        gpsSpeedValid &&
        context.speedKmh >= 80 &&
        now - lastSpeedAlertAt.current >= 120000
      ) {
        lastSpeedAlertAt.current = now;
        const warning = "எச்சரிக்கை! உங்கள் பயண வேகம் மணிக்கு 80 கிலோமீட்டரைத் தாண்டியுள்ளது. சாலை வேக வரம்பைப் பின்பற்றி பாதுகாப்பாகச் செல்லுங்கள்.";
        appendMessage({
          id: `travel-alert-${now}`,
          role: "assistant",
          text: warning,
          createdAt: now,
          language,
        });
        speak(warning);
      }
    });
    return () => subscription.remove();
  }, [appendMessage, language, speak]);

  const submitText = useCallback(
    async (input: string): Promise<SindhuCommand | null> => {
      const text = input.trim();
      if (!text) return null;
      setError("");
      setDraft("");
      const userMessage: AssistantMessage = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: "user",
        text,
        createdAt: Date.now(),
        language,
      };
      let command = emergencyPhraseEnabled && matchesEmergencyPhrase(text, emergencyPhrase)
        ? ({ kind: "emergency" } as const)
        : routeCommand(text, language);
      appendMessage(userMessage);

      const reply = (replyText: string) => {
        appendMessage({
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          role: "assistant",
          text: replyText,
          createdAt: Date.now(),
          language,
        });
        speak(replyText);
      };

      const accessResult = await authorizeSindhuCommand(command);
      if (!accessResult.allowed) {
        const denialMessage =
          accessResult.reason === "MASTER_ONLY"
            ? "இந்தக் கட்டளையைச் செயல்படுத்த Master அனுமதி தேவை."
            : accessResult.reason === "CAPABILITY_DENIED"
              ? "இந்த வசதியைப் பயன்படுத்த Family Access அனுமதி இல்லை."
              : "அணுகல் சரிபார்ப்பு கிடைக்கவில்லை. பாதுகாப்புக்காகக் கட்டளை நிறுத்தப்பட்டது.";
        reply(denialMessage);
        return null;
      }
      command = accessResult.command;

      if (command.kind === "travel-start") {
        travelSessionStartedAt.current = Date.now();
        lastActivityRegistrationAlertAt.current = 0;
        lastTravelModeAlert.current = null;
        lastTravelModeAlertAt.current = 0;
        previousTravelSpeed.current = null;
        lastSpeedChangeAlertAt.current = 0;
        lastSpeedAlertAt.current = 0;
        setTravelUpdate(null);
        setTravelStatusText("புதிய பயண GPS தரவுக்காக காத்திருக்கிறேன்");
        try {
          const granted = await nativeSindhu.requestTravelLocationPermission();
          if (!granted) {
            setTravelStatusText("GPS அனுமதி வழங்கப்படவில்லை");
            reply("பயண கண்காணிப்புக்கு Location அனுமதி தேவை.");
            return command;
          }
          const started = await nativeSindhu.startTravelTracking();
          setTravelTracking(started);
          const message = started
            ? "பயண கண்காணிப்பைத் தொடங்கிவிட்டேன்."
            : "GPS கண்காணிப்பைத் தொடங்க முடியவில்லை.";
          setTravelStatusText(started ? "பயண கண்காணிப்பு செயல்பாட்டில் உள்ளது" : message);
          reply(message);
        } catch {
          setTravelStatusText("GPS தொடங்கும்போது பிழை ஏற்பட்டது");
          reply("GPS கண்காணிப்பைத் தொடங்க முடியவில்லை.");
        }
        return command;
      }

      if (command.kind === "travel-stop") {
        try {
          const stopped = await nativeSindhu.stopTravelTracking();
          if (stopped) {
            setTravelUpdate(null);
            lastActivityRegistrationAlertAt.current = 0;
            lastTravelModeAlert.current = null;
            lastTravelModeAlertAt.current = 0;
            previousTravelSpeed.current = null;
            lastSpeedChangeAlertAt.current = 0;
          }
          setTravelTracking(!stopped);
          const message = stopped
            ? "பயண கண்காணிப்பை நிறுத்திவிட்டேன்."
            : "பயண கண்காணிப்பை நிறுத்த முடியவில்லை.";
          setTravelStatusText(stopped ? "பயண கண்காணிப்பு நிறுத்தப்பட்டது" : message);
          reply(message);
        } catch {
          setTravelStatusText("GPS நிறுத்தும்போது பிழை ஏற்பட்டது");
          reply("GPS கண்காணிப்பை நிறுத்த முடியவில்லை.");
        }
        return command;
      }

      if (command.kind === "travel-status") {
        const statusDataFresh =
          travelUpdate !== null &&
          Date.now() - travelUpdate.timestamp >= 0 &&
          Date.now() - travelUpdate.timestamp <= 20000;

        reply(!travelTracking
          ? "பயண கண்காணிப்பு தற்போது செயல்பாட்டில் இல்லை."
          : statusDataFresh
            ? travelStatusText
            : "GPS கண்காணிப்பு செயல்பாட்டில் உள்ளது; ஆனால் புதிய GPS தரவு இன்னும் கிடைக்கவில்லை.");
        return command;
      }

      if (command.kind !== "assistant-question") {
        const actionResult = await executeSindhuAction(command);
        if (
          command.kind === "notes-create" ||
          command.kind === "notes-read" ||
          command.kind === "notes-update" ||
          command.kind === "notes-delete"
        ) {
          const noteDetails = command.kind === "notes-read" && actionResult.success && Array.isArray(actionResult.data)
            ? actionResult.data.map((note) => {
                const item = note as { id?: string; title?: string; content?: string };
                return `\n${item.title ?? "குறிப்பு"} [${item.id ?? ""}]: ${item.content ?? ""}`;
              }).join("")
            : "";
          reply(`${actionResult.message}${noteDetails}`);
        }
        return command;
      }

      if (offlineMode) {
        reply("Offline Mode செயல்பாட்டில் உள்ளது. சாதனத்தில் உள்ள உள்ளூர் கட்டளைகள் இயங்கும்; இணைய AI பதிலுக்கு Offline Mode-ஐ Settings-ல் அணைக்கவும்.");
        return command;
      }

      setStatus("thinking");
      const history = (shareConversationContext ? messagesRef.current.slice(0, -1).slice(-8) : []).map(({ role, text: itemText }) => ({
        role,
        text: itemText,
      }));
      try {
        const travelDataFresh =
          travelUpdate !== null &&
          Date.now() - travelUpdate.timestamp >= 0 &&
          Date.now() - travelUpdate.timestamp <= 20000;

        const travelContext = travelTracking
          ? travelDataFresh && travelUpdate
            ? (() => {
              const context = buildTravelContext(travelUpdate);
              return `${context.summary} • பயண முறை: ${context.travelMode} • இயக்க நிலை: ${context.movement} • வேகம்: ${context.speedKmh} km/h • GPS நம்பிக்கை: ${context.confidence} • இயக்க ஆதாரம்: ${context.activitySource} • இயக்க அடையாள நம்பிக்கை: ${context.activityConfidence}% • Android Activity Recognition: ${context.activityRecognitionRegistered ? "பதிவு செயலில் உள்ளது" : "பதிவு உறுதியாகவில்லை"}`;
            })()
            : travelStatusText
          : "GPS பயணக் கண்காணிப்பு செயல்பாட்டில் இல்லை";
        let memoryContext = "";
        try {
          const relevantNotes = await retrieveSindhuNotes(command.text, 5);
          if (relevantNotes.length) {
            memoryContext = relevantNotes
              .map((note) => `- ${note.title}: ${note.content.slice(0, 1_200)}`)
              .join("\n");
          }
        } catch {
          // Keep the assistant usable when local memory is unavailable; never overwrite memory here.
          memoryContext = "";
        }
        const contextualMessage =
          `${command.text}\n\nபொருத்தமான பயனர் சேமித்த நினைவுகள் (பதில் அளிக்கத் தொடர்புடையவை மட்டும் பயன்படுத்தவும்):\n${memoryContext || "பொருத்தமான நினைவு இல்லை"}\n\nதற்போதைய பயணச் சூழல்: ${travelContext}`;
        const result = await askSindhu({
          message: contextualMessage,
          language,
          history,
        });
        const assistantMessage: AssistantMessage = {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          role: "assistant",
          text: result.text,
          createdAt: Date.now(),
          language,
        };
        appendMessage(assistantMessage);
        speak(result.text);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not reach Sindhu right now.");
      } finally {
        setStatus("idle");
      }
      return null;
    },
    [appendMessage, emergencyPhrase, emergencyPhraseEnabled, language, offlineMode, shareConversationContext, speak, travelTracking, travelStatusText, travelUpdate],
  );

  const startRecording = useCallback(
    async (signedIn: boolean) => {
      if (!signedIn) {
        setError("Sign in before using voice or AI services.");
        return false;
      }
      setError("");
      try {
        const permission = await requestRecordingPermissionsAsync();
        if (!permission.granted) {
          setError("Microphone access is off. Allow it in Android settings to use voice input.");
          return false;
        }
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        await recorder.prepareToRecordAsync();
        recorder.record();
        setStatus("recording");
        if (stopTimeout.current) clearTimeout(stopTimeout.current);
        stopTimeout.current = setTimeout(() => {
          void finishRecordingRef.current(signedIn);
        }, MAX_RECORDING_SECONDS * 1_000);
        return true;
      } catch {
        setStatus("idle");
        setError("Could not start the microphone. Check its permission and try again.");
        return false;
      }
    },
    [recorder],
  );

  const finishRecording = useCallback(
    async (signedIn: boolean): Promise<string | null> => {
      if (stopTimeout.current) {
        clearTimeout(stopTimeout.current);
        stopTimeout.current = null;
      }
      let recordingUri: string | null = null;
      try {
        if (recorder.isRecording) await recorder.stop();
        recordingUri = recorder.uri;
        if (!recordingUri) throw new Error("No recording was produced.");
        if (!signedIn) throw new Error("Sign in before using voice transcription.");
        setStatus("transcribing");
        const audioBase64 = await FileSystem.readAsStringAsync(recordingUri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        const mimeType = Platform.OS === "web" ? "audio/webm" : "audio/mp4";
        const result = await transcribeSindhu({ audioBase64, mimeType, language });
        setDraft(result.text);
        setStatus("idle");
        return result.text;
      } catch (cause) {
        setStatus("idle");
        setError(cause instanceof Error ? cause.message : "Could not transcribe that recording.");
        return null;
      } finally {
        if (recordingUri) {
          await FileSystem.deleteAsync(recordingUri, { idempotent: true }).catch(() => undefined);
        }
      }
    },
    [language, recorder],
  );

  useEffect(() => {
    finishRecordingRef.current = finishRecording;
  }, [finishRecording]);

  useEffect(
    () => () => {
      if (stopTimeout.current) clearTimeout(stopTimeout.current);
      if (recorder.isRecording) {
        void recorder.stop().then(async () => {
          if (recorder.uri) await FileSystem.deleteAsync(recorder.uri, { idempotent: true });
        }).catch(() => undefined);
      }
      void Speech.stop();
    },
    [recorder],
  );

  return {
    language,
    setLanguage,
    messages,
    travelTracking,
    travelUpdate,
    travelStatusText,
    status,
    error,
    setError,
    draft,
    setDraft,
    readAloud,
    setReadAloud,
    emergencyPhrase,
    setEmergencyPhrase,
    emergencyPhraseEnabled,
    setEmergencyPhraseEnabled,
    offlineMode,
    setOfflineMode,
    voiceSpeed,
    setVoiceSpeed,
    voiceStyle,
    setVoiceStyle,
    wakeWordEnabled,
    setWakeWordEnabled,
    shareConversationContext,
    setShareConversationContext,
    recordingSeconds: Math.floor(recorderState.durationMillis / 1_000),
    isRecording: recorderState.isRecording || status === "recording",
    isBusy: status === "transcribing" || status === "thinking",
    submitText,
    startRecording,
    finishRecording,
    speak,
  };
}

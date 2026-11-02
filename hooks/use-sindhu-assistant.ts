import { useCallback, useEffect, useRef, useState } from "react";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import * as FileSystem from "expo-file-system/legacy";
import * as Speech from "expo-speech";
import { Platform } from "react-native";
import { askSindhu, transcribeSindhu } from "@/lib/sindhu/api";
import { matchesEmergencyPhrase, routeCommand } from "@/lib/sindhu/command-router";
import type { AssistantMessage, Language, SindhuCommand } from "@/lib/sindhu/commands";

export type AssistantStatus = "idle" | "recording" | "transcribing" | "thinking";

const MAX_RECORDING_SECONDS = 24;

export function useSindhuAssistant() {
  const [language, setLanguage] = useState<Language>("ta");
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const messagesRef = useRef<AssistantMessage[]>([]);
  const [status, setStatus] = useState<AssistantStatus>("idle");
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const [readAloud, setReadAloud] = useState(true);
  const [emergencyPhrase, setEmergencyPhrase] = useState("சிந்து பாதுகாப்பு சொல்");
  const [emergencyPhraseEnabled, setEmergencyPhraseEnabled] = useState(false);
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
            (language === "ta"
              ? matchingVoices.find((voice) => /female|woman/i.test(voice.name))
              : undefined) ?? matchingVoices[0];
          await Speech.stop();
          Speech.speak(text, {
            language: locale,
            ...(selectedVoice ? { voice: selectedVoice.identifier } : {}),
            rate: 0.92,
            pitch: 1.02,
            onError: () => setError("Text-to-speech is unavailable on this device."),
          });
        } catch {
          setError("Text-to-speech is unavailable on this device.");
        }
      })();
    },
    [language, readAloud],
  );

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
      const command = emergencyPhraseEnabled && matchesEmergencyPhrase(text, emergencyPhrase)
        ? ({ kind: "emergency" } as const)
        : routeCommand(text, language);
      appendMessage(userMessage);

      if (command.kind !== "assistant-question") return command;

      setStatus("thinking");
      const history = messagesRef.current.slice(0, -1).slice(-8).map(({ role, text: itemText }) => ({
        role,
        text: itemText,
      }));
      try {
        const result = await askSindhu({ message: command.text, language, history });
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
    [appendMessage, emergencyPhrase, emergencyPhraseEnabled, language, speak],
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
    recordingSeconds: Math.floor(recorderState.durationMillis / 1_000),
    isRecording: recorderState.isRecording || status === "recording",
    isBusy: status === "transcribing" || status === "thinking",
    submitText,
    startRecording,
    finishRecording,
    speak,
  };
}

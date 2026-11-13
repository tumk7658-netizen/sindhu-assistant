import { NativeEventEmitter, NativeModules, Platform } from "react-native";
import { processSindhuVoiceTranscript } from "./protocol-voice-integration";
import type { SindhuProtocolMode } from "./protocol-security";

type VoiceEventModule = {
  addListener?: (eventName: string) => void;
  removeListeners?: (count: number) => void;
};

type TranscriptEvent = {
  transcript?: string;
  text?: string;
};

export function subscribeSindhuProtocolVoiceEvents(
  getCurrentMode: () => SindhuProtocolMode,
  onResult: (result: Awaited<ReturnType<typeof processSindhuVoiceTranscript>>) => void,
) {
  if (Platform.OS !== "android") return () => {};

  const nativeModule = NativeModules.SindhuVoice as VoiceEventModule | undefined;
  if (!nativeModule) return () => {};

  const emitter = new NativeEventEmitter(nativeModule as never);
  let busy = false;

  const subscription = emitter.addListener(
    "onTranscript",
    async (event: TranscriptEvent) => {
      const transcript = event?.transcript ?? event?.text ?? "";
      if (!transcript.trim() || busy) return;

      busy = true;
      try {
        const result = await processSindhuVoiceTranscript(
          transcript,
          getCurrentMode(),
        );
        if (result) {
          onResult(result);
        }
      } finally {
        busy = false;
      }
    },
  );

  return () => subscription.remove();
}

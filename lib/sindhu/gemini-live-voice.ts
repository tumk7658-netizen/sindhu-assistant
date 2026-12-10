import { NativeEventEmitter, NativeModules, Platform } from "react-native";
import { apiCall } from "@/lib/_core/api";

type LiveTokenResponse = {
  token: string;
  model: string;
  expiresAt: string;
  singleUse: true;
  responseModality: "AUDIO";
};

type GeminiLiveNativeModule = {
  startGeminiLive(token: string, model: string): Promise<boolean>;
  stopGeminiLive(): Promise<boolean>;
  stopListening(): Promise<unknown>;
  addListener(eventName: string): void;
  removeListeners(count: number): void;
};

export type GeminiLiveEvent = { event: string; detail?: string };

const native = NativeModules.SindhuVoice as GeminiLiveNativeModule | undefined;
const emitter = Platform.OS === "android" && native ? new NativeEventEmitter(native) : null;

/** Fetch a one-use token from XASI and start native PCM streaming. */
export async function startGeminiLiveVoice(): Promise<void> {
  if (Platform.OS !== "android" || !native) {
    throw new Error("Gemini Live native audio is available on Android only.");
  }
  // Avoid microphone contention with the preserved legacy Dolphin foreground service.
  await native.stopListening();
  const session = await apiCall<LiveTokenResponse>("/api/sindhu/live-token", { method: "POST" });
  if (!session.token || !session.model) throw new Error("XASI server returned an invalid Gemini Live session.");
  await native.startGeminiLive(session.token, session.model);
}

export async function stopGeminiLiveVoice(): Promise<void> {
  if (Platform.OS === "android" && native) await native.stopGeminiLive();
}

export function addGeminiLiveListener(listener: (event: GeminiLiveEvent) => void): { remove: () => void } {
  if (!emitter) return { remove: () => undefined };
  const subscription = emitter.addListener("onGeminiLiveEvent", listener);
  return { remove: () => subscription.remove() };
}

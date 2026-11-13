import { NativeModules, Platform } from "react-native";

type NativeVoiceEngine = {
  startListening(): Promise<unknown> | void;
  stopListening(): Promise<unknown> | void;
  getStatus(): Promise<unknown>;
};

type LegacySherpaVoice = {
  startSherpaListening?: () => Promise<unknown>;
  stopSherpaListening?: () => Promise<unknown>;
  getSherpaStatus?: () => Promise<unknown>;
};

const expoVoice = (() => {
  try {
    const module = requireOptionalExpoVoice();
    return module;
  } catch {
    return null;
  }
})();

function requireOptionalExpoVoice(): NativeVoiceEngine | null {
  try {
    const module = require("@/modules/sindhu-voice");
    return module?.SindhuVoice ?? module?.default ?? null;
  } catch {
    return null;
  }
}

const legacy = NativeModules.SindhuVoice as
  | (NativeVoiceEngine & LegacySherpaVoice)
  | undefined;

export type NativeVoiceStatus = {
  available: boolean;
  platform: string;
  engine: "SHERPA_ONNX_DOLPHIN" | "EXPO_NATIVE" | "UNAVAILABLE";
};

export async function startSindhuNativeListening(): Promise<boolean> {
  if (Platform.OS !== "android") return false;

  if (legacy?.startSherpaListening) {
    await legacy.startSherpaListening();
    return true;
  }

  if (expoVoice?.startListening) {
    await expoVoice.startListening();
    return true;
  }

  if (legacy?.startListening) {
    await legacy.startListening();
    return true;
  }

  return false;
}

export async function stopSindhuNativeListening(): Promise<void> {
  if (legacy?.stopSherpaListening) {
    await legacy.stopSherpaListening();
    return;
  }

  if (expoVoice?.stopListening) {
    await expoVoice.stopListening();
    return;
  }

  await legacy?.stopListening?.();
}

export async function getSindhuNativeVoiceStatus(): Promise<NativeVoiceStatus> {
  if (Platform.OS !== "android") {
    return {
      available: false,
      platform: Platform.OS,
      engine: "UNAVAILABLE",
    };
  }

  if (legacy?.startSherpaListening) {
    return {
      available: true,
      platform: Platform.OS,
      engine: "SHERPA_ONNX_DOLPHIN",
    };
  }

  if (expoVoice || legacy) {
    return {
      available: true,
      platform: Platform.OS,
      engine: "EXPO_NATIVE",
    };
  }

  return {
    available: false,
    platform: Platform.OS,
    engine: "UNAVAILABLE",
  };
}

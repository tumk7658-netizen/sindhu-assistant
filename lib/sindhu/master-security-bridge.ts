import { NativeModules, Platform } from "react-native";

export type MasterSessionStatus = {
  active: boolean;
  remainingMs: number;
};

export type MasterSessionResult = {
  active: boolean;
  durationMs: number;
};

export type SpeakerResult = {
  success: boolean;
  similarity?: number;
};

type LegacyMasterNative = {
  createMasterSecretCodes(): Promise<string[]>;
  verifyMasterTrustedSession(codes: string[]): Promise<MasterSessionResult>;
  isMasterTrustedSessionActive(): Promise<MasterSessionStatus>;
  beginSpeakerEnrollment(): void;
  beginSpeakerVerification(): void;
  enrollMasterSpeaker(): Promise<SpeakerResult>;
  verifyMasterSpeaker(): Promise<SpeakerResult>;
};

const native = NativeModules.SindhuVoice as
  | LegacyMasterNative
  | undefined;

function requireNative(): LegacyMasterNative {
  if (Platform.OS !== "android" || !native) {
    throw new Error("Sindhu native Master Security module unavailable");
  }
  return native;
}

export const masterSecurityBridge = {
  createSecretCodes(): Promise<string[]> {
    return requireNative().createMasterSecretCodes();
  },

  verifyTrustedSession(codes: string[]): Promise<MasterSessionResult> {
    if (!Array.isArray(codes) || codes.length !== 3 ||
        codes.some(code => typeof code !== "string" || !code.trim())) {
      return Promise.reject(new Error("Three valid secret codes are required"));
    }
    return requireNative().verifyMasterTrustedSession(codes);
  },

  getSessionStatus(): Promise<MasterSessionStatus> {
    return requireNative().isMasterTrustedSessionActive();
  },

  beginSpeakerEnrollment(): void {
    requireNative().beginSpeakerEnrollment();
  },

  beginSpeakerVerification(): void {
    requireNative().beginSpeakerVerification();
  },

  enrollMasterSpeaker(): Promise<SpeakerResult> {
    return requireNative().enrollMasterSpeaker();
  },

  verifyMasterSpeaker(): Promise<SpeakerResult> {
    return requireNative().verifyMasterSpeaker();
  },
};

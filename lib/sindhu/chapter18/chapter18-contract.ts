export type MasterIdentityFactor =
  | "fingerprint"
  | "face"
  | "secret_code";

export type SindhuProtocol =
  | "ORDINARY"
  | "SAFETY"
  | "EMERGENCY";

export type MasterAuthResult = {
  authorized: boolean;
  verifiedFactors: MasterIdentityFactor[];
  missingFactors: MasterIdentityFactor[];
  reason:
    | "AUTHORIZED"
    | "INVALID_FACTOR"
    | "MASTER_IDENTITY_MISMATCH"
    | "VERIFICATION_UNAVAILABLE"
    | "INCOMPLETE";
};

export type IdentityVerificationAdapter = {
  verifyFingerprint(): Promise<boolean>;
  verifyFace(): Promise<boolean>;
  verifySecretCode(): Promise<boolean>;
};

export type SindhuVoiceProfile = {
  language: "ta-IN";
  preferredVoice: "female";
  naturalSpeech: true;
  emotionalIntonation: true;
  avoidRoboticDelivery: true;
  providerVoiceId?: string;
};

export type SindhuSpeechAdapter = {
  speak(
    text: string,
    profile: SindhuVoiceProfile
  ): Promise<void>;
};

export type ProtocolState = {
  protocol: SindhuProtocol;
  masterAuthenticated: boolean;
  changedAt: number;
};

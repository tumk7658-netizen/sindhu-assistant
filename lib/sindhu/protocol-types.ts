export type SindhuProtocolMode =
  | "ORDINARY"
  | "SAFETY"
  | "EMERGENCY";

export type SindhuRestrictedCapability =
  | "assistant"
  | "approved_calls"
  | "youtube"
  | "emergency_dialer";

export type SindhuProtocolResult = {
  success: boolean;
  mode: SindhuProtocolMode;
  message: string;
  masterVerified: boolean;
};

export type SindhuEmergencyFallbackResult = {
  success: boolean;
  requiresUserConfirmation: boolean;
  message: string;
};

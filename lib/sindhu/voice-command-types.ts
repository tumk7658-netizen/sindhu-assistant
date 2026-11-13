export type SindhuMasterVoiceAction =
  | "SAFETY_ACTIVATE"
  | "SAFETY_CANCEL"
  | "ORDINARY_ACTIVATE"
  | "EMERGENCY_ACTIVATE";

export type SindhuVoiceCommandResult = {
  handled: boolean;
  success: boolean;
  action?: SindhuMasterVoiceAction;
  message: string;
  timestamp: number;
};

export type SindhuVoiceAuditEvent = {
  action: SindhuMasterVoiceAction;
  success: boolean;
  timestamp: number;
  reason?: string;
};

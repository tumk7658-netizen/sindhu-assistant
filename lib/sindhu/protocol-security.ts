export type SindhuProtocolMode =
  | "ORDINARY"
  | "EMERGENCY"
  | "SAFETY"
  | "GUEST_RESTRICTED";

export type SindhuProtocolCommand =
  | "EMERGENCY_PROTOCOL_ACTIVATED"
  | "SAFETY_PROTOCOL"
  | "ORDINARY_PROTOCOL"
  | "SAFETY_PROTOCOL_CANCEL";

export type ProtocolTransition = {
  accepted: boolean;
  mode: SindhuProtocolMode;
  requiresMasterReauthentication: boolean;
  actions: string[];
  reason?: string;
};

const restrictedCapabilities = [
  "approved_calls",
  "youtube",
];

export type SindhuProtocolTransitionResult =
  | {
      accepted: false;
      mode: SindhuProtocolMode;
      command?: SindhuProtocolCommand;
      reason: string;
      requiresMasterReauthentication?: boolean;
      actions?: string[];
    }
  | {
      accepted: true;
      mode: SindhuProtocolMode;
      command?: SindhuProtocolCommand;
      requiresMasterReauthentication: boolean;
      actions: string[];
      reason?: never;
    };

export function transitionSindhuProtocol(
  currentMode: SindhuProtocolMode,
  command: SindhuProtocolCommand,
  masterSessionActive: boolean,
): SindhuProtocolTransitionResult {
  if (!masterSessionActive) {
    return {
      accepted: false,
      mode: currentMode,
      command,
      reason: "MASTER_SESSION_REQUIRED",
    };
  }




  switch (command) {
    case "EMERGENCY_PROTOCOL_ACTIVATED":
      return {
        accepted: true,
        mode: "EMERGENCY",
        requiresMasterReauthentication: false,
        actions: [
          "REQUEST_LOCATION_PERMISSION",
          "OBTAIN_CURRENT_LOCATION",
          "VERIFY_OFFICIAL_EMERGENCY_CONTACT",
          "REQUEST_MASTER_APPROVAL_BEFORE_SENDING",
          "RECORD_AUDIT_EVENT",
        ],
      };

    case "SAFETY_PROTOCOL":
      return {
        accepted: true,
        mode: "SAFETY",
        requiresMasterReauthentication: false,
        actions: [
          "ENTER_RESTRICTED_GUEST_INTERFACE",
          "HIDE_PERSONAL_MESSAGES_AND_FILES",
          "ALLOW_ONLY_APPROVED_CAPABILITIES",
          "REQUEST_OS_SCREEN_PINNING_WHEN_SUPPORTED",
          "RECORD_AUDIT_EVENT",
        ],
      };

    case "ORDINARY_PROTOCOL":
      return {
        accepted: true,
        mode: "ORDINARY",
        requiresMasterReauthentication: false,
        actions: [
          "RESTORE_NORMAL_MASTER_INTERFACE",
          "RECORD_AUDIT_EVENT",
        ],
      };

    case "SAFETY_PROTOCOL_CANCEL":
      if (currentMode !== "SAFETY" && currentMode !== "GUEST_RESTRICTED") {
        return {
          accepted: false,
          mode: currentMode,
          requiresMasterReauthentication: false,
          actions: [],
          reason: "SAFETY_MODE_NOT_ACTIVE",
        };
      }
      return {
        accepted: true,
        mode: "ORDINARY",
        requiresMasterReauthentication: true,
        actions: [
          "END_SAFETY_RESTRICTIONS",
          "KEEP_MASTER_CONTROLS_LOCKED",
          "REQUIRE_MASTER_BIOMETRIC_AND_SECRET_CODE",
          "RECORD_AUDIT_EVENT",
        ],
      };

    default:
      return {
        accepted: false,
        mode: currentMode,
        command,
        requiresMasterReauthentication: false,
        actions: [],
        reason: "UNSUPPORTED_PROTOCOL_COMMAND",
      };
}
}

export function getRestrictedProtocolCapabilities(): readonly string[] {
  return restrictedCapabilities;
}

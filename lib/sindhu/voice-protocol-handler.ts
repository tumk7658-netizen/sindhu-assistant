import {
  activateSindhuSafetyMode,
  activateSindhuOrdinaryMode,
  activateSindhuEmergencyMode,
} from "./protocol-command-service";

import type {
  SindhuMasterVoiceAction,
  SindhuVoiceCommandResult,
} from "./voice-command-types";

export async function handleSindhuMasterVoiceAction(
  action: SindhuMasterVoiceAction
): Promise<SindhuVoiceCommandResult> {
  const timestamp = Date.now();

  try {
    let result;

    switch (action) {
      case "SAFETY_ACTIVATE":
        result = await activateSindhuSafetyMode();
        break;

      case "SAFETY_CANCEL":
      case "ORDINARY_ACTIVATE":
        result = await activateSindhuOrdinaryMode();
        break;

      case "EMERGENCY_ACTIVATE":
        result = await activateSindhuEmergencyMode();
        break;

      default:
        return {
          handled: false,
          success: false,
          message: "Unsupported Master voice action.",
          timestamp,
        };
    }

    return {
      handled: true,
      success: result.success,
      action,
      message: result.message,
      timestamp,
    };
  } catch (error) {
    return {
      handled: true,
      success: false,
      action,
      message:
        error instanceof Error
          ? error.message
          : "Master authorization failed.",
      timestamp,
    };
  }
}

import {
  activateSafetyProtocol,
  activateOrdinaryProtocol,
  activateEmergencyProtocol,
} from "./safety-protocol-service";

import {
  getSindhuProtocolMode,
  updateSindhuProtocolMode,
} from "./protocol-session-store";

import type {
  SindhuProtocolMode,
  SindhuProtocolResult,
} from "./protocol-types";

async function applyProtocol(
  mode: SindhuProtocolMode
): Promise<SindhuProtocolResult> {
  try {
    let result: unknown;

    if (mode === "SAFETY") {
      result = await activateSafetyProtocol();
    } else if (mode === "EMERGENCY") {
      result = await activateEmergencyProtocol();
    } else {
      result = await activateOrdinaryProtocol();
    }

    const success =
      typeof result === "object" &&
      result !== null &&
      "success" in result
        ? (result as { success: boolean }).success
        : true;

    if (!success) {
      return {
        success: false,
        mode: getSindhuProtocolMode(),
        message: "Protocol activation was not confirmed.",
        masterVerified: false,
      };
    }

    updateSindhuProtocolMode(mode);

    return {
      success: true,
      mode,
      message: `Sindhu ${mode} protocol activated.`,
      masterVerified: true,
    };
  } catch (error) {
    return {
      success: false,
      mode: getSindhuProtocolMode(),
      message:
        error instanceof Error
          ? error.message
          : "Master authorization failed.",
      masterVerified: false,
    };
  }
}

export function activateSindhuSafetyMode() {
  return applyProtocol("SAFETY");
}

export function activateSindhuEmergencyMode() {
  return applyProtocol("EMERGENCY");
}

export function activateSindhuOrdinaryMode() {
  return applyProtocol("ORDINARY");
}

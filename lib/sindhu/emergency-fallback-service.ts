import { Linking } from "react-native";
import { nativeSindhu } from "./android-bridge";
import { verifySindhuMaster } from "./master-biometric-service";

import type {
  SindhuEmergencyFallbackResult,
} from "./protocol-types";

/**
 * Prepares the emergency dialer fallback.
 *
 * It does not automatically place a call.
 * The user must explicitly confirm before the dialer opens.
 */
export async function prepareSindhuEmergencyDialer(
  emergencyNumber: string
): Promise<SindhuEmergencyFallbackResult> {
  const number = emergencyNumber.replace(/[^\d+]/g, "");

  if (!number || number.length < 3 || number.length > 16) {
    return {
      success: false,
      requiresUserConfirmation: false,
      message: "Invalid emergency contact number.",
    };
  }

  try {
    const master = await verifySindhuMaster();

    if (!master) {
      return {
        success: false,
        requiresUserConfirmation: false,
        message: "Master verification is required.",
      };
    }

    return {
      success: true,
      requiresUserConfirmation: true,
      message:
        `Emergency dialer is ready for ${number}. ` +
        "Confirm before opening the phone dialer.",
    };
  } catch {
    return {
      success: false,
      requiresUserConfirmation: false,
      message: "Master verification failed.",
    };
  }
}

/**
 * Call this function only after the user confirms.
 * Opens the dialer; it does not silently place a call.
 */
export async function openConfirmedEmergencyDialer(
  emergencyNumber: string
): Promise<boolean> {
  const number = emergencyNumber.replace(/[^\d+]/g, "");

  if (!number || number.length < 3 || number.length > 16) {
    return false;
  }

  try {
    const master = await verifySindhuMaster();

    if (!master) {
      return false;
    }

    const url = `tel:${number}`;

    if (!(await Linking.canOpenURL(url))) {
      return false;
    }

    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

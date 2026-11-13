import { Platform } from "react-native";

import { nativeSindhu } from "./android-bridge";
import {
  loadSindhuAccessProfile,
  isMasterAccess,
} from "./family-access-service";

export type MasterVerificationResult = {
  authorized: boolean;
  reason:
    | "VERIFIED"
    | "NOT_AUTHENTICATED"
    | "NOT_MASTER"
    | "BIOMETRIC_UNAVAILABLE"
    | "BIOMETRIC_FAILED"
    | "PLATFORM_UNSUPPORTED"
    | "ERROR";
};

export async function verifySindhuMaster(
  reason = "Master authorization required",
): Promise<MasterVerificationResult> {
  try {
    if (Platform.OS !== "android") {
      return {
        authorized: false,
        reason: "PLATFORM_UNSUPPORTED",
      };
    }

    // First verify the authenticated server-side identity.
    const profile = await loadSindhuAccessProfile();

    if (!profile.authenticated) {
      return {
        authorized: false,
        reason: "NOT_AUTHENTICATED",
      };
    }

    if (!isMasterAccess(profile)) {
      return {
        authorized: false,
        reason: "NOT_MASTER",
      };
    }

    // Only a server-authorized Master reaches the biometric prompt.
    const available = await nativeSindhu.isBiometricAvailable();

    if (!available) {
      return {
        authorized: false,
        reason: "BIOMETRIC_UNAVAILABLE",
      };
    }

    const authenticated =
      await nativeSindhu.authenticateMaster(reason);

    if (!authenticated) {
      return {
        authorized: false,
        reason: "BIOMETRIC_FAILED",
      };
    }

    return {
      authorized: true,
      reason: "VERIFIED",
    };
  } catch {
    return {
      authorized: false,
      reason: "ERROR",
    };
  }
}

export async function requireSindhuMasterVerification(
  reason: string,
): Promise<void> {
  const result = await verifySindhuMaster(reason);

  if (!result.authorized) {
    throw new Error(
      `Master verification failed: ${result.reason}`,
    );
  }
}

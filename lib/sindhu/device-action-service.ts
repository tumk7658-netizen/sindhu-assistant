import { Platform } from "react-native";

import type { SindhuCommand } from "./commands";

import { nativeSindhu } from "./android-bridge";

import {
  requestCameraPermission,
  requestLocationPermission,
} from "./runtime-permissions";

import {
  verifySindhuMaster,
} from "./master-biometric-service";

import {
  authorizeSindhuCommand,
} from "./command-router";

export type DeviceActionResult = {
  success: boolean;
  message: string;
  data?: unknown;
};

function failure(message: string): DeviceActionResult {
  return {
    success: false,
    message,
  };
}

function success(
  message: string,
  data?: unknown,
): DeviceActionResult {
  return {
    success: true,
    message,
    data,
  };
}

async function verifyCommandAuthorization(
  command: SindhuCommand,
): Promise<boolean> {
  const result = await authorizeSindhuCommand(command);
  return result.allowed;
}

async function requireMaster(
  reason: string,
): Promise<boolean> {
  const result = await verifySindhuMaster(reason);
  return result.authorized;
}

export async function executeSindhuDeviceAction(
  command: SindhuCommand,
): Promise<DeviceActionResult> {
  if (Platform.OS !== "android") {
    return failure("Android சாதனம் தேவை.");
  }

  try {
    const authorized = await verifyCommandAuthorization(command);

    if (!authorized) {
      return failure("இந்தச் செயல்பாட்டிற்கு அனுமதி இல்லை.");
    }

    switch (command.kind) {
      case "call": {
        const verified = await requireMaster(
          "Master authorization for phone dialer",
        );

        if (!verified) {
          return failure("Master சரிபார்ப்பு தோல்வியடைந்தது.");
        }

        await nativeSindhu.openDialer(command.number);
        return success("Phone Dialer திறக்கப்பட்டது.");
      }

      case "camera": {
        const verified = await requireMaster(
          "Master authorization for camera",
        );

        if (!verified) {
          return failure("Master சரிபார்ப்பு தோல்வியடைந்தது.");
        }

        const permitted = await requestCameraPermission();

        if (!permitted) {
          return failure("Camera Permission வழங்கப்படவில்லை.");
        }

        await nativeSindhu.openCamera();
        return success("Camera திறக்கப்பட்டது.");
      }

      case "media-control": {
        const verified = await requireMaster(
          "Master authorization for media control",
        );

        if (!verified) {
          return failure("Master சரிபார்ப்பு தோல்வியடைந்தது.");
        }

        await nativeSindhu.sendMediaKey(command.action);
        return success("Media கட்டளை அனுப்பப்பட்டது.");
      }

      case "travel-start":
      case "travel-status": {
        const verified = await requireMaster(
          "Master authorization for location access",
        );

        if (!verified) {
          return failure("Master சரிபார்ப்பு தோல்வியடைந்தது.");
        }

        const permitted = await requestLocationPermission();

        if (!permitted) {
          return failure("Location Permission வழங்கப்படவில்லை.");
        }

        const location = await nativeSindhu.getLastKnownLocation();

        return success(
          "கிடைத்த கடைசி சாதன இருப்பிடத் தகவல் பெறப்பட்டது.",
          location,
        );
      }

      case "travel-stop": {
        const verified = await requireMaster(
          "Master authorization for travel control",
        );

        if (!verified) {
          return failure("Master சரிபார்ப்பு தோல்வியடைந்தது.");
        }

        return success(
          "Travel நிறுத்தும் கட்டளை அங்கீகரிக்கப்பட்டது. "
          + "தற்போதைய tracking service இணைப்பு தனியாகத் தேவை.",
        );
      }

      default:
        return failure(
          "இந்தக் கட்டளை Device Action Service-க்கு உரியது அல்ல.",
        );
    }
  } catch (error) {
    return failure(
      error instanceof Error
        ? error.message
        : "சாதனச் செயல்பாட்டில் பிழை ஏற்பட்டது.",
    );
  }
}

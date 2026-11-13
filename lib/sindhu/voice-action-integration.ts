import type { SindhuCommand } from "./commands";

import { normalizeSindhuVoiceText } from "./voice-text-utils";

import {
  startSindhuTravel,
  getSindhuTravelStatus,
  stopSindhuTravel,
} from "./travel-gps-service";

import {
  activateSafetyProtocol,
  activateOrdinaryProtocol,
  activateEmergencyProtocol,
  cancelSafetyProtocol,
} from "./safety-protocol-service";

import { executeSindhuDeviceAction } from "./device-action-service";

export type VoiceIntegrationResult = {
  handled: boolean;
  success: boolean;
  message: string;
  data?: unknown;
};

function result(
  handled: boolean,
  success: boolean,
  message: string,
  data?: unknown,
): VoiceIntegrationResult {
  return { handled, success, message, data };
}

export async function handleSindhuVoiceIntegration(
  transcript: string,
  command: SindhuCommand,
): Promise<VoiceIntegrationResult> {
  const text = normalizeSindhuVoiceText(transcript);

  try {
    // Master-only protocol voice commands.
    if (text === "safety protocol") {
      const response = await activateSafetyProtocol();
      return result(true, response.authorized, response.message, response);
    }

    if (text === "ordinary protocol") {
      const response = await activateOrdinaryProtocol();
      return result(true, response.authorized, response.message, response);
    }

    if (text === "safety protocol cancel") {
      const response = await cancelSafetyProtocol();
      return result(true, response.authorized, response.message, response);
    }

    if (text === "emergency protocol activated") {
      const response = await activateEmergencyProtocol();
      return result(true, response.authorized, response.message, response);
    }

    // Travel GPS commands.
    switch (command.kind) {
      case "travel-start": {
        const status = await startSindhuTravel();
        return result(
          true,
          true,
          "பயண GPS தொடங்கப்பட்டது. இருப்பிடத் தகவல் பெறப்பட்டது.",
          status,
        );
      }

      case "travel-status": {
        const status = await getSindhuTravelStatus();
        return result(
          true,
          true,
          "பயண நிலை பெறப்பட்டது.",
          status,
        );
      }

      case "travel-stop": {
        await stopSindhuTravel();
        return result(true, true, "பயண GPS நிறுத்தப்பட்டது.");
      }

      case "assistant-question":
        return result(false, false, "Assistant கேள்வி.");

      default:
        break;
    }

    // Device actions such as camera, dialer and media.
    const deviceResult = await executeSindhuDeviceAction(command);

    if (
      command.kind === "camera" ||
      command.kind === "call" ||
      command.kind === "media-control"
    ) {
      return result(
        true,
        deviceResult.success,
        deviceResult.message,
        deviceResult.data,
      );
    }

    return result(false, false, "இந்தக் கட்டளை இந்த Integration-க்கு உரியது அல்ல.");
  } catch (error) {
    return result(
      true,
      false,
      error instanceof Error
        ? error.message
        : "Voice Integration செயல்பாட்டில் பிழை ஏற்பட்டது.",
    );
  }
}

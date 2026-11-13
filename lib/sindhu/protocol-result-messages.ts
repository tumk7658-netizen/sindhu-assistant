import type { SindhuProtocolTransitionResult } from "./protocol-security";

const rejectionMessages: Record<string, string> = {
  MASTER_SESSION_REQUIRED: "Master சரிபார்ப்பு இல்லாததால் இந்த நெறிமுறையை இயக்க அனுமதி இல்லை.",
  SAFETY_MODE_NOT_ACTIVE: "Safety Protocol தற்போது செயல்பாட்டில் இல்லை.",
  UNSUPPORTED_PROTOCOL_COMMAND: "இந்த நெறிமுறை கட்டளை ஆதரிக்கப்படவில்லை.",
};

const modeMessages: Record<string, string> = {
  EMERGENCY: "Emergency Protocol செயல்படுத்தப்பட்டது.",
  SAFETY: "Safety Protocol செயல்படுத்தப்பட்டது.",
  ORDINARY: "Ordinary Protocol செயல்படுத்தப்பட்டது.",
  GUEST_RESTRICTED: "Restricted Guest Mode செயல்பாட்டில் உள்ளது.",
};

export function getSindhuProtocolResultMessage(
  result: SindhuProtocolTransitionResult,
): string {
  if (!result.accepted) {
    return rejectionMessages[result.reason] ??
      "பாதுகாப்பு சரிபார்ப்பு தோல்வியடைந்தது. கட்டளை நிறைவேற்றப்படவில்லை.";
  }

  if (result.requiresMasterReauthentication) {
    return "Safety Mode முடிக்கப்பட்டது. Master கட்டுப்பாடுகளை மீண்டும் திறக்க மறுசரிபார்ப்பு தேவை.";
  }

  return modeMessages[result.mode] ??
    "நெறிமுறை நிலை மாற்றப்பட்டது.";
}

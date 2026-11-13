import { verifySindhuMaster } from "./master-biometric-service";

export type SindhuProtocol =
  | "ORDINARY"
  | "SAFETY"
  | "EMERGENCY";

export type ProtocolResult = {
  authorized: boolean;
  protocol: SindhuProtocol;
  message: string;
};

let activeProtocol: SindhuProtocol = "ORDINARY";

export function getSindhuProtocol(): SindhuProtocol {
  return activeProtocol;
}

export async function activateSafetyProtocol(): Promise<ProtocolResult> {
  const verified = await verifySindhuMaster(
    "Master verification for Safety Protocol",
  );

  if (!verified.authorized) {
    return {
      authorized: false,
      protocol: activeProtocol,
      message: "Master சரிபார்ப்பு தோல்வியடைந்தது.",
    };
  }

  activeProtocol = "SAFETY";

  return {
    authorized: true,
    protocol: activeProtocol,
    message:
      "Safety Protocol செயல்படுத்தப்பட்டது. " +
      "சாதனத்தின் ஆதரிக்கப்படும் Restricted Mode இணைப்பு தேவை.",
  };
}

export async function activateOrdinaryProtocol(): Promise<ProtocolResult> {
  const verified = await verifySindhuMaster(
    "Master verification to return to Ordinary Protocol",
  );

  if (!verified.authorized) {
    return {
      authorized: false,
      protocol: activeProtocol,
      message: "Master சரிபார்ப்பு தோல்வியடைந்தது.",
    };
  }

  activeProtocol = "ORDINARY";

  return {
    authorized: true,
    protocol: activeProtocol,
    message: "Ordinary Protocol செயல்படுத்தப்பட்டது.",
  };
}

export async function activateEmergencyProtocol(): Promise<ProtocolResult> {
  const verified = await verifySindhuMaster(
    "Master verification for Emergency Protocol",
  );

  if (!verified.authorized) {
    return {
      authorized: false,
      protocol: activeProtocol,
      message: "Emergency Protocol தொடங்க Master சரிபார்ப்பு தேவை.",
    };
  }

  activeProtocol = "EMERGENCY";

  return {
    authorized: true,
    protocol: activeProtocol,
    message:
      "Emergency Protocol அங்கீகரிக்கப்பட்டது. " +
      "அதிகாரப்பூர்வ அவசர உதவி பெறுநர் மற்றும் தொடர்பு வழி " +
      "சரிபார்க்கப்படும் வரை எந்தச் செய்தியும் அனுப்பப்படவில்லை.",
  };
}

export async function cancelSafetyProtocol(): Promise<ProtocolResult> {
  if (activeProtocol !== "SAFETY") {
    return {
      authorized: false,
      protocol: activeProtocol,
      message: "Safety Protocol தற்போது செயல்பாட்டில் இல்லை.",
    };
  }

  return activateOrdinaryProtocol();
}

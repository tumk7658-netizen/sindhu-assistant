import {
  SindhuProtocolCommand,
  SindhuProtocolMode,
  ProtocolTransition,
  transitionSindhuProtocol,
} from "./protocol-security";
import { masterSecurityBridge } from "./master-security-bridge";

export type ProtocolCommandResult = ProtocolTransition & {
  sessionActive: boolean;
};

const commandMap: Record<string, SindhuProtocolCommand> = {
  "emergency protocol activated": "EMERGENCY_PROTOCOL_ACTIVATED",
  "safety protocol": "SAFETY_PROTOCOL",
  "ordinary protocol": "ORDINARY_PROTOCOL",
  "safety protocol cancel": "SAFETY_PROTOCOL_CANCEL",
};

export function parseSindhuProtocolCommand(
  transcript: string,
): SindhuProtocolCommand | null {
  const normalized = transcript
    .normalize("NFC")
    .trim()
    .toLocaleLowerCase("ta-IN")
    .replace(/[.!?。]+$/u, "")
    .replace(/\s+/g, " ");

  return commandMap[normalized] ?? null;
}

export async function handleSindhuProtocolCommand(
  transcript: string,
  currentMode: SindhuProtocolMode,
): Promise<ProtocolCommandResult | null> {
  const command = parseSindhuProtocolCommand(transcript);
  if (!command) return null;

  let sessionActive = false;
  try {
    const status = await masterSecurityBridge.getSessionStatus();
    sessionActive = status.active === true;
  } catch {
    return {
      accepted: false,
      mode: currentMode,
      requiresMasterReauthentication: true,
      actions: [],
      reason: "MASTER_SECURITY_MODULE_UNAVAILABLE",
      sessionActive: false,
    };
  }

  const transition = transitionSindhuProtocol(
    currentMode,
    command,
    sessionActive,
  );

  return {
    ...transition,
    requiresMasterReauthentication:
      transition.requiresMasterReauthentication === true,
    actions: transition.actions ?? [],
    sessionActive,
  };
}

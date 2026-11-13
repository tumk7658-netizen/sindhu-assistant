import { masterSecurityBridge } from "./master-security-bridge";
import { transitionSindhuProtocol, type SindhuProtocolMode } from "./protocol-security";
import { parseSindhuTamilProtocolIntent } from "./tamil-protocol-intents";

export async function handleSindhuTamilProtocolCommand(
  transcript: string,
  currentMode: SindhuProtocolMode,
) {
  const command = parseSindhuTamilProtocolIntent(transcript);
  if (!command) return null;

  const session = await masterSecurityBridge.getSessionStatus();
  const masterSessionActive = session.active === true;

  const transition = transitionSindhuProtocol(
    currentMode,
    command,
    masterSessionActive,
  );

  return {
    recognized: true,
    command,
    authorized: masterSessionActive,
    transition,
  };
}

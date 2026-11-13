import { masterSecurityBridge } from "./master-security-bridge";
import {
  SindhuProtocolMode,
  transitionSindhuProtocol,
} from "./protocol-security";

export type SafetyGuestState = {
  active: boolean;
  mode: SindhuProtocolMode;
  allowedCapabilities: string[];
  hiddenCapabilities: string[];
  osScreenPinningRequested: boolean;
  masterControlsLocked: boolean;
};

export interface SafetyGuestAdapters {
  enterRestrictedAppInterface(allowed: string[]): Promise<boolean>;
  requestOsScreenPinning(): Promise<boolean>;
  hidePersonalContent(): Promise<void>;
  restoreNormalInterface(): Promise<void>;
  writeAudit(event: string): Promise<void>;
}

const ALLOWED = ["approved_calls", "youtube"];
const HIDDEN = [
  "whatsapp",
  "personal_messages",
  "personal_files",
  "account_settings",
  "master_security",
  "secret_codes",
  "device_security",
];

export async function activateSafetyGuestMode(
  adapters: SafetyGuestAdapters,
): Promise<SafetyGuestState> {
  const auth = await masterSecurityBridge.getSessionStatus().catch(() => ({
    active: false,
    remainingMs: 0,
  }));

  if (!auth.active) {
    await adapters.writeAudit("SAFETY_MODE_DENIED");
    throw new Error("MASTER_AUTHORIZATION_REQUIRED");
  }

  const transition = transitionSindhuProtocol("ORDINARY", "SAFETY_PROTOCOL", true);
  if (!transition.accepted) {
    throw new Error("SAFETY_PROTOCOL_REJECTED");
  }

  const entered = await adapters.enterRestrictedAppInterface(ALLOWED);
  if (!entered) {
    await adapters.writeAudit("SAFETY_RESTRICTED_INTERFACE_FAILED");
    throw new Error("RESTRICTED_INTERFACE_UNAVAILABLE");
  }

  await adapters.hidePersonalContent();
  const pinned = await adapters.requestOsScreenPinning().catch(() => false);
  await adapters.writeAudit("SAFETY_GUEST_MODE_ACTIVATED");

  return {
    active: true,
    mode: "SAFETY",
    allowedCapabilities: [...ALLOWED],
    hiddenCapabilities: [...HIDDEN],
    osScreenPinningRequested: pinned,
    masterControlsLocked: true,
  };
}

export async function cancelSafetyGuestMode(
  adapters: SafetyGuestAdapters,
): Promise<{ ended: boolean; masterReauthenticationRequired: boolean }> {
  const auth = await masterSecurityBridge.getSessionStatus().catch(() => ({
    active: false,
    remainingMs: 0,
  }));

  if (!auth.active) {
    await adapters.writeAudit("SAFETY_CANCEL_DENIED");
    return {
      ended: false,
      masterReauthenticationRequired: true,
    };
  }

  const transition = transitionSindhuProtocol("SAFETY", "SAFETY_PROTOCOL_CANCEL", true);
  if (!transition.accepted) {
    return {
      ended: false,
      masterReauthenticationRequired: true,
    };
  }

  await adapters.writeAudit("SAFETY_GUEST_MODE_CANCELLED");
  return {
    ended: true,
    masterReauthenticationRequired: true,
  };
}

export async function restoreMasterInterfaceAfterSafety(
  adapters: SafetyGuestAdapters,
  biometricAndSecretVerified: boolean,
): Promise<boolean> {
  if (!biometricAndSecretVerified) return false;

  const auth = await masterSecurityBridge.getSessionStatus().catch(() => ({
    active: false,
    remainingMs: 0,
  }));

  if (!auth.active) return false;

  await adapters.restoreNormalInterface();
  await adapters.writeAudit("MASTER_INTERFACE_RESTORED");
  return true;
}

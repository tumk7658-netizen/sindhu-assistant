import type {
  SindhuProtocolMode,
  SindhuRestrictedCapability,
} from "./protocol-types";

const SAFETY_ALLOWED = new Set<SindhuRestrictedCapability>([
  "assistant",
  "approved_calls",
  "youtube",
  "emergency_dialer",
]);

const ORDINARY_ALLOWED = new Set<SindhuRestrictedCapability>([
  "assistant",
  "approved_calls",
  "youtube",
  "emergency_dialer",
]);

export function isSindhuCapabilityAllowed(
  mode: SindhuProtocolMode,
  capability: SindhuRestrictedCapability
): boolean {
  if (mode === "EMERGENCY") {
    return capability === "emergency_dialer";
  }

  if (mode === "SAFETY") {
    return SAFETY_ALLOWED.has(capability);
  }

  return ORDINARY_ALLOWED.has(capability);
}

export function getSindhuRestrictedCapabilities(
  mode: SindhuProtocolMode
): SindhuRestrictedCapability[] {
  if (mode === "EMERGENCY") {
    return ["emergency_dialer"];
  }

  if (mode === "SAFETY") {
    return [...SAFETY_ALLOWED];
  }

  return [...ORDINARY_ALLOWED];
}

/**
 * Private messages, personal files, account settings,
 * medical records and Master controls must not be exposed
 * through the Safety Mode UI.
 */
export function isSindhuPrivateScreen(
  screenId: string
): boolean {
  const blocked = new Set([
    "whatsapp",
    "private_messages",
    "personal_files",
    "master_settings",
    "medical_records",
    "account_security",
    "family_management",
  ]);

  return blocked.has(screenId.trim().toLowerCase());
}

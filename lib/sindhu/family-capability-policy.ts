import type {
  SindhuFamilyCapability,
  SindhuFamilyRole,
} from "./family-access-contract";

const FAMILY_ALLOWLIST = new Set<SindhuFamilyCapability>([
  "assistant.chat",
  "whatsapp.open",
  "youtube.open",
  "browser.open",
  "notes.read",
  "notes.write",
  "home_device.control",
  "bike.supported_action",
]);

const MASTER_ONLY_TERMS = [
  "master",
  "owner",
  "biometric",
  "fingerprint",
  "face",
  "security",
  "emergency",
  "protocol",
  "surveillance",
  "location.history",
  "travel.history",
  "family.manage",
  "device.enroll",
];

export function isSindhuFamilyCapability(
  value: string,
): value is SindhuFamilyCapability {
  return FAMILY_ALLOWLIST.has(value as SindhuFamilyCapability);
}

export function isSindhuMasterOnlyCapability(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return MASTER_ONLY_TERMS.some(
    (term) => normalized === term || normalized.startsWith(term + ".") ||
      normalized.includes("." + term + "."),
  );
}

export function isSindhuCapabilityAllowedForRole(
  role: SindhuFamilyRole,
  capability: string,
): boolean {
  if (role === "MASTER") return false;
  if (role !== "FAMILY") return false;
  if (isSindhuMasterOnlyCapability(capability)) return false;
  return isSindhuFamilyCapability(capability);
}

export function getSindhuFamilyCapabilities(): SindhuFamilyCapability[] {
  return [...FAMILY_ALLOWLIST];
}

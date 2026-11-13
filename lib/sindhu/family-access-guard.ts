export type FamilyCapability =
  | "assistant"
  | "whatsapp"
  | "youtube"
  | "browser"
  | "notes"
  | "home_devices"
  | "supported_bike";

export type SindhuAccessProfile = {
  authenticated: boolean;
  role: string;
  capabilities: string[];
  masterControlsVisible: boolean;
};

const FAMILY_ALLOWED = new Set<FamilyCapability>([
  "assistant",
  "whatsapp",
  "youtube",
  "browser",
  "notes",
  "home_devices",
  "supported_bike",
]);

const MASTER_ONLY_MARKERS = [
  "master",
  "master_security",
  "master_access",
  "secret_codes",
  "trusted_session",
  "security_events",
  "device_security",
];

export function resolveFamilyCapabilities(
  profile: SindhuAccessProfile,
): FamilyCapability[] {
  if (!profile.authenticated || profile.role !== "family") return [];
  return [...new Set(profile.capabilities)].filter(
    (capability): capability is FamilyCapability =>
      FAMILY_ALLOWED.has(capability as FamilyCapability),
  );
}

export function canFamilyOpenRoute(
  profile: SindhuAccessProfile,
  route: string,
): boolean {
  if (!profile.authenticated || profile.role !== "family") return false;

  const normalized = route.toLowerCase();
  if (MASTER_ONLY_MARKERS.some(marker => normalized.includes(marker))) {
    return false;
  }

  return true;
}

export function canFamilyUseCapability(
  profile: SindhuAccessProfile,
  capability: string,
): boolean {
  if (!profile.authenticated || profile.role !== "family") return false;
  return FAMILY_ALLOWED.has(capability as FamilyCapability) &&
    profile.capabilities.includes(capability);
}

export function sanitizeFamilyProfile(
  profile: SindhuAccessProfile,
): SindhuAccessProfile {
  if (profile.role !== "family") return profile;

  return {
    authenticated: profile.authenticated,
    role: "family",
    capabilities: resolveFamilyCapabilities(profile),
    masterControlsVisible: false,
  };
}


export function isMasterOnlyRoute(route: string): boolean {
  const normalized = route.toLowerCase();
  return MASTER_ONLY_MARKERS.some(marker => normalized.includes(marker));
}

export function canFamilyAccessProfile(
  profile: SindhuAccessProfile | null | undefined,
): boolean {
  return profile?.authenticated === true && profile.role === "family";
}

export function familyCapabilityForCommand(
  command: string,
): FamilyCapability | null {
  const normalized = command.trim().toLowerCase();
  const allowed: FamilyCapability[] = [
    "assistant",
    "whatsapp",
    "youtube",
    "browser",
    "notes",
    "home_devices",
    "supported_bike",
  ];
  return allowed.includes(normalized as FamilyCapability)
    ? normalized as FamilyCapability
    : null;
}

export const FAMILY_CAPABILITY_DENIED = "FAMILY_CAPABILITY_DENIED";

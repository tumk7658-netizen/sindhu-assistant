import type {
  SindhuAccessProfile,
  SindhuFamilyApi,
  SindhuFamilyCapability,
  SindhuAuthorizationResult,
} from "./family-access-contract";
import {
  isSindhuCapabilityAllowedForRole,
} from "./family-capability-policy";
import {
  clearSindhuFamilyAccessSession,
  getSindhuFamilyAccessSession,
  setSindhuFamilyAccessSession,
} from "./family-access-session";

function validProfile(profile: SindhuAccessProfile): boolean {
  return profile.authenticated === true &&
    profile.role === "FAMILY";
}

export async function refreshSindhuFamilyProfile(
  api: SindhuFamilyApi,
): Promise<SindhuAccessProfile> {
  try {
    const profile = await api.loadProfile();
    if (!validProfile(profile)) {
      clearSindhuFamilyAccessSession();
      throw new Error("FAMILY_PROFILE_REJECTED");
    }
    setSindhuFamilyAccessSession(profile);
    return profile;
  } catch (error) {
    clearSindhuFamilyAccessSession();
    throw error;
  }
}

export async function authorizeSindhuFamilyCapability(
  api: SindhuFamilyApi,
  capability: SindhuFamilyCapability,
): Promise<SindhuAuthorizationResult> {
  const profile = getSindhuFamilyAccessSession();

  if (!profile || !validProfile(profile)) {
    clearSindhuFamilyAccessSession();
    return { allowed: false, reason: "NO_VALID_FAMILY_SESSION" };
  }

  if (!isSindhuCapabilityAllowedForRole(profile.role, capability)) {
    return { allowed: false, reason: "CAPABILITY_NOT_ALLOWED" };
  }

  try {
    // Server authorization is mandatory; local policy is not sufficient.
    const serverAllowed = await api.authorize(capability);
    if (serverAllowed !== true) {
      return { allowed: false, reason: "SERVER_DENIED" };
    }
    return { allowed: true, capability };
  } catch {
    return { allowed: false, reason: "AUTHORIZATION_SERVICE_UNAVAILABLE" };
  }
}

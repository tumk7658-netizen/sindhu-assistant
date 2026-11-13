import type {
  SindhuFamilyUiContext,
  SindhuFamilyUiRole,
} from "./family-ui-contract";
import { getFamilyUiFeatures } from "./family-ui-policy";

interface FamilyUiProfileInput {
  authenticated?: boolean;
  role?: string;
  capabilities?: readonly string[];
  masterControlsVisible?: boolean;
}

export function createFamilyUiBoundary(
  profile: FamilyUiProfileInput | null | undefined,
): SindhuFamilyUiContext {
  if (!profile || profile.authenticated !== true) {
    return {
      authenticated: false,
      role: "DENIED",
      features: [],
      masterControlsVisible: false,
      masterDataAvailable: false,
      reason: "NOT_AUTHENTICATED",
    };
  }

  const normalizedRole = String(profile.role ?? "").toLowerCase();

  if (normalizedRole === "master" || normalizedRole === "admin") {
    return {
      authenticated: true,
      role: "MASTER",
      features: [],
      masterControlsVisible: false,
      masterDataAvailable: false,
      reason: "MASTER_ACCESS",
    };
  }

  if (normalizedRole !== "family") {
    return {
      authenticated: false,
      role: "DENIED",
      features: [],
      masterControlsVisible: false,
      masterDataAvailable: false,
      reason: "UNSUPPORTED_ROLE",
    };
  }

  if (profile.masterControlsVisible === true) {
    return {
      authenticated: false,
      role: "DENIED",
      features: [],
      masterControlsVisible: false,
      masterDataAvailable: false,
      reason: "MASTER_FLAG_IN_FAMILY_PROFILE",
    };
  }

  return {
    authenticated: true,
    role: "FAMILY" as SindhuFamilyUiRole,
    features: getFamilyUiFeatures(profile.capabilities ?? []),
    masterControlsVisible: false,
    masterDataAvailable: false,
    reason: "FAMILY_ACCESS",
  };
}

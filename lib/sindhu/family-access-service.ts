import { apiCall } from "@/lib/_core/api";
import type {
  SindhuFamilyApi,
  SindhuFamilyCapability,
} from "./family-access-contract";
import {
  authorizeSindhuFamilyCapability,
  refreshSindhuFamilyProfile,
} from "./family-access-gateway";
import {
  sanitizeFamilyProfile,
  type SindhuAccessProfile,
} from "./family-access-guard";

export type SindhuAuthenticatedProfile = SindhuAccessProfile;

export type SindhuCapability =
  | "assistant"
  | "whatsapp"
  | "youtube"
  | "browser"
  | "notes"
  | "home_devices"
  | "supported_bike";

type TrpcResult<T> = {
  result?: {
    data?: {
      json?: T;
    };
  };
};

async function familyTrpcQuery<T>(
  procedure: string,
  input?: unknown,
): Promise<T> {
  const query = encodeURIComponent(JSON.stringify({ json: input ?? {} }));
  const response = await apiCall<TrpcResult<T>>(
    `/api/trpc/${procedure}?input=${query}`,
  );
  const data = response?.result?.data;
  if (data && Object.prototype.hasOwnProperty.call(data, "json")) {
    return data.json as T;
  }
  throw new Error(`Invalid response from ${procedure}`);
}

export async function loadSindhuAccessProfile(): Promise<SindhuAccessProfile> {
  try {
    const master = await apiCall<SindhuAccessProfile>("/api/xasi/access");
    if (master.authenticated && master.role === "master") return sanitizeFamilyProfile(master);
  } catch { /* Non-master accounts use the family gateway. */ }
  const profile = await familyTrpcQuery<{
    authenticated?: boolean;
    role?: "master" | "family" | "user";
    capabilities?: string[];
    masterControlsVisible?: boolean;
  }>("family.accessProfile");

  const normalized: SindhuAccessProfile = {
    authenticated: profile.authenticated === true,
    role: profile.role ?? "user",
    capabilities: Array.isArray(profile.capabilities)
      ? profile.capabilities
      : [],
    masterControlsVisible: profile.masterControlsVisible === true,
  };

  return sanitizeFamilyProfile(normalized);
}

export function isFamilyAccess(profile: SindhuAccessProfile): boolean {
  return profile.authenticated && profile.role === "family";
}

export function isMasterAccess(profile: SindhuAccessProfile): boolean {
  return (
    profile.authenticated &&
    (profile.role === "master" || profile.masterControlsVisible === true)
  );
}

export async function authorizeFamilyCapability(
  capability: SindhuCapability,
): Promise<boolean> {
  const profile = await loadSindhuAccessProfile();

  if (!profile.authenticated || profile.role !== "family") return false;
  if (!profile.capabilities.includes(capability)) return false;

  try {
    const result = await familyTrpcQuery<{
      authorized?: boolean;
      role?: string;
      capability?: string;
    }>("family.authorizeCapability", { capability });

    return (
      result.authorized === true &&
      result.role === "family" &&
      result.capability === capability
    );
  } catch {
    return false;
  }
}

const FAMILY_GATEWAY_CAPABILITY_MAP: Record<
  SindhuCapability,
  SindhuFamilyCapability
> = {
  assistant: "assistant.chat",
  whatsapp: "whatsapp.open",
  youtube: "youtube.open",
  browser: "browser.open",
  notes: "notes.read",
  home_devices: "home_device.control",
  supported_bike: "bike.supported_action",
};

const FAMILY_GATEWAY_SERVER_MAP: Record<
  SindhuFamilyCapability,
  SindhuCapability
> = {
  "assistant.chat": "assistant",
  "whatsapp.open": "whatsapp",
  "youtube.open": "youtube",
  "browser.open": "browser",
  "notes.read": "notes",
  "notes.write": "notes",
  "home_device.control": "home_devices",
  "bike.supported_action": "supported_bike",
};

const sindhuFamilyGatewayApi: SindhuFamilyApi = {
  async loadProfile() {
    const profile = await loadSindhuAccessProfile();

    return {
      authenticated: profile.authenticated,
      role:
        profile.role === "family"
          ? "FAMILY"
          : profile.role === "master"
            ? "MASTER"
            : "UNAUTHENTICATED",
      capabilities: profile.capabilities
        .map((capability) => {
          return FAMILY_GATEWAY_CAPABILITY_MAP[
            capability as SindhuCapability
          ];
        })
        .filter(
          (value): value is SindhuFamilyCapability =>
            typeof value === "string",
        ),
    };
  },

  async authorize(capability) {
    const legacyCapability = FAMILY_GATEWAY_SERVER_MAP[capability];
    if (!legacyCapability) return false;
    return authorizeFamilyCapability(legacyCapability);
  },
};

export async function authorizeFamilyGatewayCapability(
  capability: SindhuCapability,
): Promise<boolean> {
  const gatewayCapability = FAMILY_GATEWAY_CAPABILITY_MAP[capability];
  if (!gatewayCapability) return false;

  await refreshSindhuFamilyProfile(sindhuFamilyGatewayApi);
  const result = await authorizeSindhuFamilyCapability(
    sindhuFamilyGatewayApi,
    gatewayCapability,
  );
  return result.allowed === true;
}

export async function authorizeFamilyCommand(
  command: string,
): Promise<boolean> {
  const mapping: Record<string, SindhuCapability> = {
    "assistant-question": "assistant",
    "whatsapp-open": "whatsapp",
    "whatsapp-draft": "whatsapp",
    "youtube-open": "youtube",
    "youtube-search": "youtube",
    "browser-open": "browser",
    "browser-search": "browser",
    navigate: "browser",
    "notes-create": "notes",
    "notes-read": "notes",
    "notes-update": "notes",
    "notes-delete": "notes",
  };

  const capability = mapping[command];
  if (!capability) return false;
  return authorizeFamilyCapability(capability);
}

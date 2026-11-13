export type SindhuFamilyRole = "MASTER" | "FAMILY" | "GUEST" | "UNAUTHENTICATED";

export type SindhuFamilyCapability =
  | "assistant.chat"
  | "whatsapp.open"
  | "youtube.open"
  | "browser.open"
  | "notes.read"
  | "notes.write"
  | "home_device.control"
  | "bike.supported_action";

export type SindhuFamilyAction = {
  capability: SindhuFamilyCapability;
  target?: string;
  payload?: Record<string, unknown>;
};

export type SindhuAccessProfile = {
  authenticated: boolean;
  role: SindhuFamilyRole;
  userId?: string | number;
  deviceId?: string;
  expiresAt?: number;
  capabilities?: string[];
};

export type SindhuAuthorizationResult =
  | { allowed: true; capability: SindhuFamilyCapability }
  | { allowed: false; reason: string };

export type SindhuFamilyApi = {
  loadProfile(): Promise<SindhuAccessProfile>;
  authorize(capability: SindhuFamilyCapability): Promise<boolean>;
};

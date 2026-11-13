export type SindhuFamilyUiRole = "FAMILY" | "MASTER" | "DENIED";

export type SindhuFamilyUiCapability =
  | "assistant.chat"
  | "whatsapp.open"
  | "youtube.open"
  | "browser.open"
  | "notes.read"
  | "notes.write"
  | "home_device.control"
  | "bike.supported_action";

export type SindhuFamilyUiFeature =
  | "assistant"
  | "whatsapp"
  | "youtube"
  | "browser"
  | "notes"
  | "homeDevices"
  | "bike";

export interface SindhuFamilyUiContext {
  authenticated: boolean;
  role: SindhuFamilyUiRole;
  features: SindhuFamilyUiFeature[];
  masterControlsVisible: false;
  masterDataAvailable: false;
  reason:
    | "FAMILY_ACCESS"
    | "MASTER_ACCESS"
    | "NOT_AUTHENTICATED"
    | "UNSUPPORTED_ROLE"
    | "MASTER_FLAG_IN_FAMILY_PROFILE";
}

export interface SindhuFamilyUiAuditEvent {
  event: "UI_CONTEXT_RESOLVED" | "UI_ACTION_ALLOWED" | "UI_ACTION_DENIED";
  role: SindhuFamilyUiRole;
  capability?: SindhuFamilyUiCapability;
  reason: string;
  timestamp: number;
}

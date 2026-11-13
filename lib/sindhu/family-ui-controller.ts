import {
  loadSindhuAccessProfile,
  authorizeFamilyGatewayCapability,
  type SindhuCapability,
} from "./family-access-service";
import { createFamilyUiBoundary } from "./family-ui-boundary";
import { recordFamilyUiAudit } from "./family-ui-audit";
import {
  isFamilyUiCapability,
  FAMILY_UI_CAPABILITY_FEATURES,
} from "./family-ui-policy";
import type {
  SindhuFamilyUiCapability,
  SindhuFamilyUiContext,
} from "./family-ui-contract";

const FAMILY_UI_SERVER_CAPABILITY: Record<
  SindhuFamilyUiCapability,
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

export async function loadSindhuFamilyUiContext(): Promise<SindhuFamilyUiContext> {
  try {
    const profile = await loadSindhuAccessProfile();
    const context = createFamilyUiBoundary(profile);

    recordFamilyUiAudit("UI_CONTEXT_RESOLVED", context.role, context.reason);
    return context;
  } catch {
    const denied = createFamilyUiBoundary(null);
    recordFamilyUiAudit(
      "UI_CONTEXT_RESOLVED",
      "DENIED",
      "PROFILE_LOAD_FAILED",
    );
    return denied;
  }
}

export async function authorizeSindhuFamilyUiAction(
  capability: SindhuFamilyUiCapability,
): Promise<boolean> {
  if (!isFamilyUiCapability(capability)) {
    recordFamilyUiAudit("UI_ACTION_DENIED", "DENIED", "UNKNOWN_CAPABILITY");
    return false;
  }

  try {
    const context = await loadSindhuFamilyUiContext();

    if (!context.authenticated || context.role !== "FAMILY") {
      recordFamilyUiAudit(
        "UI_ACTION_DENIED",
        context.role,
        "FAMILY_ROLE_REQUIRED",
        capability,
      );
      return false;
    }

    const feature = FAMILY_UI_CAPABILITY_FEATURES[capability];
    if (!context.features.includes(feature)) {
      recordFamilyUiAudit(
        "UI_ACTION_DENIED",
        "FAMILY",
        "FEATURE_NOT_IN_PROFILE",
        capability,
      );
      return false;
    }

    const allowed = await authorizeFamilyGatewayCapability(
      FAMILY_UI_SERVER_CAPABILITY[capability],
    );

    recordFamilyUiAudit(
      allowed ? "UI_ACTION_ALLOWED" : "UI_ACTION_DENIED",
      "FAMILY",
      allowed ? "SERVER_AUTHORIZED" : "SERVER_DENIED",
      capability,
    );

    return allowed;
  } catch {
    recordFamilyUiAudit(
      "UI_ACTION_DENIED",
      "FAMILY",
      "AUTHORIZATION_ERROR",
      capability,
    );
    return false;
  }
}

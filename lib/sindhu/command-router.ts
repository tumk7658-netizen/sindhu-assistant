import type { Language, SindhuCommand } from "./commands";
import { routeCommand } from "./command-parser";
import {
  loadSindhuAccessProfile,
  authorizeFamilyGatewayCapability,
  isMasterAccess,
} from "./family-access-service";

export { matchesEmergencyPhrase, parseMediaAction, routeCommand } from "./command-parser";

export type FamilyCommandResult =
  | { allowed: true; command: SindhuCommand }
  | {
      allowed: false;
      reason: "UNAUTHENTICATED" | "MASTER_ONLY" | "CAPABILITY_DENIED";
    };

export async function authorizeSindhuCommand(
  command: SindhuCommand,
): Promise<FamilyCommandResult> {
  const profile = await loadSindhuAccessProfile();

  if (!profile.authenticated) {
    return { allowed: false, reason: "UNAUTHENTICATED" };
  }

  if (isMasterAccess(profile)) {
    return { allowed: true, command };
  }

  if (profile.role !== "family") {
    return { allowed: false, reason: "MASTER_ONLY" };
  }

  let capability:
    | "assistant"
    | "whatsapp"
    | "youtube"
    | "browser"
    | "notes"
    | "home_devices"
    | "supported_bike"
    | null = null;

  switch (command.kind) {
    case "assistant-question":
      capability = "assistant";
      break;

    case "whatsapp-open":
    case "whatsapp-draft":
      capability = "whatsapp";
      break;

    case "youtube-open":
    case "youtube-search":
      capability = "youtube";
      break;

    case "navigate":
    case "browser-open":
    case "browser-search":
      capability = "browser";
      break;

    case "notes-create":
    case "notes-read":
    case "notes-update":
    case "notes-delete":
      capability = "notes";
      break;

    default:
      return { allowed: false, reason: "MASTER_ONLY" };
  }

  const authorized = await authorizeFamilyGatewayCapability(capability);

  return authorized
    ? { allowed: true, command }
    : { allowed: false, reason: "CAPABILITY_DENIED" };
}

export async function routeCommandWithFamilyAccess(
  transcript: string,
  language: Language,
): Promise<FamilyCommandResult> {
  const command = routeCommand(transcript, language);
  return authorizeSindhuCommand(command);
}

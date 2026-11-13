import type { SindhuMasterVoiceAction } from "./voice-command-types";

const MASTER_ONLY_ACTIONS = new Set<SindhuMasterVoiceAction>([
  "SAFETY_ACTIVATE",
  "SAFETY_CANCEL",
  "ORDINARY_ACTIVATE",
  "EMERGENCY_ACTIVATE",
]);

export function isMasterOnlyVoiceAction(
  action: SindhuMasterVoiceAction
): boolean {
  return MASTER_ONLY_ACTIONS.has(action);
}

/**
 * Speech recognition is not proof of speaker identity.
 *
 * The actual authorization boundary is the downstream
 * server-side Master identity check plus device biometric.
 */
export function validateMasterVoiceAction(
  action: SindhuMasterVoiceAction
): { allowed: boolean; reason?: string } {
  if (!isMasterOnlyVoiceAction(action)) {
    return {
      allowed: false,
      reason: "This voice action is not authorized.",
    };
  }

  return { allowed: true };
}

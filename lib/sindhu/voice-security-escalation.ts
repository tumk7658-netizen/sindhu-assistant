import { masterSecurityBridge } from "./master-security-bridge";

export type VoiceSecurityDecision = {
  accepted: boolean;
  attempt: number;
  warning: string | null;
  lockAccess: boolean;
  notifyMaster: boolean;
  reason: string;
};

export interface VoiceSecurityAdapters {
  isVoiceLivenessValid(): Promise<boolean>;
  isVoiceReplayOrSynthetic(): Promise<boolean>;
  notifyMasterSecurityAlert(details: {
    attempt: number;
    reason: string;
    timestamp: number;
  }): Promise<void>;
  writeAudit(event: string, details?: Record<string, unknown>): Promise<void>;
  lockMasterSensitiveActions(): Promise<void>;
}

const WARNING_MESSAGES = [
  "நீங்கள் Master பாபு இல்லை; இந்தக் கட்டளைக்கு அனுமதி இல்லை.",
  "நீங்கள் Master இல்லை; கட்டளையை நிறைவேற்ற முடியாது.",
];

export async function evaluateMasterVoiceCommand(
  similarityAccepted: boolean,
  adapters: VoiceSecurityAdapters,
  previousFailures: number,
): Promise<VoiceSecurityDecision> {
  const session = await masterSecurityBridge.getSessionStatus().catch(() => ({
    active: false,
    remainingMs: 0,
  }));

  if (!session.active) {
    await adapters.writeAudit("MASTER_VOICE_COMMAND_DENIED_NO_SESSION");
    return {
      accepted: false,
      attempt: previousFailures + 1,
      warning: "Master அங்கீகாரம் தேவை.",
      lockAccess: false,
      notifyMaster: false,
      reason: "NO_TRUSTED_SESSION",
    };
  }

  const [live, synthetic] = await Promise.all([
    adapters.isVoiceLivenessValid().catch(() => false),
    adapters.isVoiceReplayOrSynthetic().catch(() => true),
  ]);

  if (similarityAccepted && live && !synthetic) {
    await adapters.writeAudit("MASTER_VOICE_COMMAND_ACCEPTED");
    return {
      accepted: true,
      attempt: 0,
      warning: null,
      lockAccess: false,
      notifyMaster: false,
      reason: "VOICE_VERIFIED",
    };
  }

  const attempt = Math.max(0, previousFailures) + 1;
  const suspicious = synthetic || !live || attempt >= 3;

  if (suspicious) {
    await adapters.lockMasterSensitiveActions();
    await adapters.writeAudit("MASTER_VOICE_SUSPICIOUS_LOCKED", {
      attempt,
      synthetic,
      live,
    });
    await adapters.notifyMasterSecurityAlert({
      attempt,
      reason: synthetic
        ? "POSSIBLE_REPLAY_OR_SYNTHETIC_VOICE"
        : "VOICE_LIVENESS_OR_IDENTITY_FAILED",
      timestamp: Date.now(),
    }).catch(() => {});

    return {
      accepted: false,
      attempt,
      warning: "சந்தேகமான குரல் கண்டறியப்பட்டது. Master அணுகல் பூட்டப்பட்டுள்ளது.",
      lockAccess: true,
      notifyMaster: true,
      reason: "SUSPICIOUS_VOICE_LOCKED",
    };
  }

  await adapters.writeAudit("MASTER_VOICE_IDENTITY_FAILED", { attempt });

  return {
    accepted: false,
    attempt,
    warning: WARNING_MESSAGES[Math.min(attempt - 1, 1)],
    lockAccess: false,
    notifyMaster: false,
    reason: "VOICE_IDENTITY_MISMATCH",
  };
}

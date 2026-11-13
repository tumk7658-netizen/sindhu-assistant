import {
  IdentityVerificationAdapter,
  SindhuSpeechAdapter,
  SindhuVoiceProfile,
} from "./chapter18-contract";

import { SindhuMasterIdentityService } from "./master-identity-service";
import { SindhuVoiceIntelligenceService } from "./voice-intelligence-service";
import { SindhuProtocolSecurityController } from "./protocol-security-controller";

export class SindhuChapter18Controller {
  readonly identity: SindhuMasterIdentityService;
  readonly voice: SindhuVoiceIntelligenceService;
  readonly protocols: SindhuProtocolSecurityController;

  constructor(options: {
    identityAdapter: IdentityVerificationAdapter;
    speechAdapter: SindhuSpeechAdapter;
    voiceProfile?: SindhuVoiceProfile;
  }) {
    this.identity = new SindhuMasterIdentityService(
      options.identityAdapter
    );

    this.voice = new SindhuVoiceIntelligenceService(
      options.speechAdapter,
      options.voiceProfile
    );

    this.protocols = new SindhuProtocolSecurityController(
      this.identity
    );
  }

  async executeMasterVoiceCommand(
    command: string
  ): Promise<boolean> {
    const normalized = command.trim().toLowerCase();

    if (!normalized) return false;

    if (normalized === "safety protocol") {
      return this.protocols.activateSafetyProtocol();
    }

    if (normalized === "ordinary protocol") {
      return this.protocols.returnToOrdinaryProtocol();
    }

    if (normalized === "emergency protocol activated") {
      return this.protocols.activateEmergencyProtocol();
    }

    if (normalized === "safety protocol cancel") {
      return this.protocols.cancelSafetyProtocol();
    }

    return false;
  }
}

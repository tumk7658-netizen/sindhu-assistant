import {
  ProtocolState,
  SindhuProtocol,
} from "./chapter18-contract";
import { SindhuMasterIdentityService } from "./master-identity-service";

export class SindhuProtocolSecurityController {
  private state: ProtocolState = {
    protocol: "ORDINARY",
    masterAuthenticated: false,
    changedAt: Date.now(),
  };

  constructor(
    private readonly identity: SindhuMasterIdentityService
  ) {}

  getState(): ProtocolState {
    return { ...this.state };
  }

  async activateMaster(): Promise<boolean> {
    const result = await this.identity.authenticateMaster();

    if (!result.authorized) {
      this.state.masterAuthenticated = false;
      this.state.changedAt = Date.now();
      return false;
    }

    this.state.masterAuthenticated = true;
    this.state.protocol = "ORDINARY";
    this.state.changedAt = Date.now();
    return true;
  }

  async activateSafetyProtocol(): Promise<boolean> {
    if (!this.state.masterAuthenticated) return false;

    this.state.protocol = "SAFETY";
    this.state.changedAt = Date.now();
    return true;
  }

  async activateEmergencyProtocol(): Promise<boolean> {
    if (!this.state.masterAuthenticated) return false;

    this.state.protocol = "EMERGENCY";
    this.state.changedAt = Date.now();
    return true;
  }

  async returnToOrdinaryProtocol(): Promise<boolean> {
    if (!this.state.masterAuthenticated) return false;

    this.state.protocol = "ORDINARY";
    this.state.changedAt = Date.now();
    return true;
  }

  async cancelSafetyProtocol(): Promise<boolean> {
    if (
      !this.state.masterAuthenticated ||
      this.state.protocol !== "SAFETY"
    ) return false;

    this.state.protocol = "ORDINARY";
    this.state.changedAt = Date.now();
    return true;
  }

  async restoreMasterAccess(): Promise<boolean> {
    this.state.masterAuthenticated = false;
    this.state.changedAt = Date.now();

    return this.activateMaster();
  }

  lockMaster(): void {
    this.state.masterAuthenticated = false;
    this.state.changedAt = Date.now();
  }
}

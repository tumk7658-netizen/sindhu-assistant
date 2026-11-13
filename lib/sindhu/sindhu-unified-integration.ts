import {
  IdentityVerificationAdapter,
  SindhuSpeechAdapter,
  SindhuVoiceProfile,
} from "./chapter18/chapter18-contract";

import { SindhuChapter18Controller } from "./chapter18/chapter18-controller";

import {
  SindhuExecutionAdapter,
} from "./chapter19/autonomy-contract";

import { SindhuAutonomousIntelligenceController } from "./chapter19/autonomous-intelligence-controller";
import { SindhuTaskExecutionController } from "./chapter19/task-execution-controller";

import {
  SindhuDeviceAdapter,
  SindhuLiveTvAdapter,
  SindhuOtpAdapter,
  SindhuUpdateProvider,
} from "./chapter20/ecosystem-contract";

import { SindhuPaintingIntelligenceService } from "./chapter20/painting-intelligence-service";
import { SindhuSmartDeviceController } from "./chapter20/smart-device-controller";
import { SindhuOfficialUpdateAwareness } from "./chapter20/official-update-awareness";
import { SindhuLiveTvController } from "./chapter20/live-tv-controller";
import { SindhuDigitalServicesOtpController } from "./chapter20/digital-services-otp-controller";
import { SindhuEcosystemController } from "./chapter20/ecosystem-controller";

export type SindhuUnifiedIntegrationOptions = {
  identityAdapter: IdentityVerificationAdapter;
  speechAdapter: SindhuSpeechAdapter;
  executionAdapter: SindhuExecutionAdapter;
  deviceAdapter: SindhuDeviceAdapter;
  updateProvider: SindhuUpdateProvider;
  liveTvAdapter: SindhuLiveTvAdapter;
  otpAdapter: SindhuOtpAdapter;
  voiceProfile?: SindhuVoiceProfile;
};

export class SindhuUnifiedIntegration {
  readonly identityAndProtocols: SindhuChapter18Controller;
  readonly autonomousAI: SindhuAutonomousIntelligenceController;
  readonly taskExecution: SindhuTaskExecutionController;
  readonly painting: SindhuPaintingIntelligenceService;
  readonly smartDevices: SindhuSmartDeviceController;
  readonly officialUpdates: SindhuOfficialUpdateAwareness;
  readonly liveTV: SindhuLiveTvController;
  readonly digitalServicesOTP: SindhuDigitalServicesOtpController;
  readonly ecosystem: SindhuEcosystemController;

  constructor(options: SindhuUnifiedIntegrationOptions) {
    this.identityAndProtocols = new SindhuChapter18Controller({
      identityAdapter: options.identityAdapter,
      speechAdapter: options.speechAdapter,
      voiceProfile: options.voiceProfile,
    });

    this.autonomousAI =
      new SindhuAutonomousIntelligenceController();

    this.taskExecution = new SindhuTaskExecutionController(
      options.executionAdapter
    );

    this.painting = new SindhuPaintingIntelligenceService();

    this.smartDevices = new SindhuSmartDeviceController(
      options.deviceAdapter
    );

    this.officialUpdates = new SindhuOfficialUpdateAwareness(
      options.updateProvider
    );

    this.liveTV = new SindhuLiveTvController(
      options.liveTvAdapter
    );

    this.digitalServicesOTP =
      new SindhuDigitalServicesOtpController(
        options.otpAdapter
      );

    this.ecosystem = new SindhuEcosystemController();
  }

  async authenticateMaster(): Promise<boolean> {
    return this.identityAndProtocols.protocols.activateMaster();
  }

  async processMasterVoiceCommand(
    command: string
  ): Promise<boolean> {
    return this.identityAndProtocols.executeMasterVoiceCommand(
      command
    );
  }

  async speakTamil(text: string): Promise<void> {
    await this.identityAndProtocols.voice.speakTamil(text);
  }

  getSystemModules() {
    return {
      identity: this.identityAndProtocols,
      autonomy: this.autonomousAI,
      taskExecution: this.taskExecution,
      painting: this.painting,
      smartDevices: this.smartDevices,
      officialUpdates: this.officialUpdates,
      liveTV: this.liveTV,
      digitalServicesOTP: this.digitalServicesOTP,
      ecosystem: this.ecosystem,
    };
  }
}

export * from "./chapter18";
export * from "./chapter19";
export * from "./chapter20";

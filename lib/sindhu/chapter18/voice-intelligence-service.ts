import {
  SindhuSpeechAdapter,
  SindhuVoiceProfile,
} from "./chapter18-contract";

const DEFAULT_TAMIL_VOICE: SindhuVoiceProfile = {
  language: "ta-IN",
  preferredVoice: "female",
  naturalSpeech: true,
  emotionalIntonation: true,
  avoidRoboticDelivery: true,
};

export class SindhuVoiceIntelligenceService {
  constructor(
    private readonly speech: SindhuSpeechAdapter,
    private readonly profile: SindhuVoiceProfile =
      DEFAULT_TAMIL_VOICE
  ) {}

  async speakTamil(text: string): Promise<void> {
    const cleanText = text.trim();

    if (!cleanText) {
      throw new Error("Sindhu voice text is empty");
    }

    await this.speech.speak(cleanText, this.profile);
  }

  getVoiceProfile(): SindhuVoiceProfile {
    return { ...this.profile };
  }
}

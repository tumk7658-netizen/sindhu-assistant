import { normalizeSindhuVoiceText } from "./voice-text-utils";
import type { SindhuMasterVoiceAction } from "./voice-command-types";

const COMMANDS: Record<string, SindhuMasterVoiceAction> = {
  "safety protocol": "SAFETY_ACTIVATE",
  "safety protocol activate": "SAFETY_ACTIVATE",
  "safety protocol cancel": "SAFETY_CANCEL",

  "ordinary protocol": "ORDINARY_ACTIVATE",
  "ordinary mode": "ORDINARY_ACTIVATE",

  "emergency protocol activated": "EMERGENCY_ACTIVATE",
  "activate emergency protocol": "EMERGENCY_ACTIVATE",

  "பாதுகாப்பு நடைமுறை": "SAFETY_ACTIVATE",
  "பாதுகாப்பு நடைமுறையை செயல்படுத்து": "SAFETY_ACTIVATE",
  "பாதுகாப்பு நடைமுறையை ரத்து செய்": "SAFETY_CANCEL",

  "இயல்பான நடைமுறை": "ORDINARY_ACTIVATE",
  "இயல்பு நிலைக்கு திரும்பு": "ORDINARY_ACTIVATE",

  "அவசர நடைமுறையை செயல்படுத்து": "EMERGENCY_ACTIVATE",
};

export function parseSindhuMasterVoiceCommand(
  transcript: string
): SindhuMasterVoiceAction | null {
  const normalized = normalizeSindhuVoiceText(transcript);

  return COMMANDS[normalized] ?? null;
}

import type { SindhuProtocolCommand } from "./protocol-security";

const COMMANDS: Array<{
  phrases: string[];
  command: SindhuProtocolCommand;
}> = [
  {
    phrases: [
      "அவசரநிலை செயல்முறையை இயக்கு",
      "அவசரநிலை நெறிமுறையை செயல்படுத்து",
      "அவசர உதவி நெறிமுறையை தொடங்கு",
      "emergency protocol activated",
    ],
    command: "EMERGENCY_PROTOCOL_ACTIVATED",
  },
  {
    phrases: [
      "பாதுகாப்பு நெறிமுறையை இயக்கு",
      "பாதுகாப்பு முறையை தொடங்கு",
      "சேஃப்டி புரோட்டோகால்",
      "safety protocol",
    ],
    command: "SAFETY_PROTOCOL",
  },
  {
    phrases: [
      "சாதாரண முறைக்கு திரும்பு",
      "சாதாரண நெறிமுறையை இயக்கு",
      "ஆர்டினரி புரோட்டோகால்",
      "ordinary protocol",
    ],
    command: "ORDINARY_PROTOCOL",
  },
  {
    phrases: [
      "பாதுகாப்பு முறையை ரத்து செய்",
      "பாதுகாப்பு நெறிமுறையை நிறுத்து",
      "சேஃப்டி புரோட்டோகால் கேன்சல்",
      "safety protocol cancel",
    ],
    command: "SAFETY_PROTOCOL_CANCEL",
  },
];

function normalizeTamilCommand(value: string): string {
  return value
    .normalize("NFC")
    .toLocaleLowerCase("ta")
    .replace(/[.,!?;:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseSindhuTamilProtocolIntent(
  transcript: string,
): SindhuProtocolCommand | null {
  const normalized = normalizeTamilCommand(transcript);
  if (!normalized) return null;

  for (const item of COMMANDS) {
    if (item.phrases.some(
      phrase => normalizeTamilCommand(phrase) === normalized,
    )) {
      return item.command;
    }
  }

  return null;
}

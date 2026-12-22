import type { Language, MediaAction, SindhuCommand } from "./commands";
import {
  loadSindhuAccessProfile,
  authorizeFamilyGatewayCapability,
  isMasterAccess,
} from "./family-access-service";

const TAMIL_DIGITS: Record<string, string> = {
  "௦": "0", "௧": "1", "௨": "2", "௩": "3",
  "௪": "4", "௫": "5", "௬": "6", "௭": "7",
  "௮": "8", "௯": "9",
};

function normalizeDigits(value: string): string {
  return value.replace(/[௦-௯]/g, (digit) => TAMIL_DIGITS[digit] ?? digit);
}

function normalizePhrase(value: string): string {
  return normalizeDigits(value)
    .toLowerCase()
    .replace(/[.,!?;:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanCapture(value: string): string {
  return value.trim().replace(/^["']|["']$/g, "");
}

export function parseMediaAction(
  transcript: string,
): MediaAction | null {
  const text = normalizePhrase(transcript);

  if (/\b(play|resume)\b|இயக்கு|தொடங்கு/.test(text)) return "play";
  if (/\b(pause)\b|நிறுத்தி வை|இடைநிறுத்து/.test(text)) return "pause";
  if (/\b(next|skip)\b|அடுத்த பாடல்/.test(text)) return "next";
  if (/\b(previous|back)\b|முந்தைய பாடல்/.test(text)) return "previous";
  if (/\b(stop)\b|நிறுத்து/.test(text)) return "stop";

  return null;
}

export function matchesEmergencyPhrase(
  transcript: string,
  phrase = "emergency protocol activated",
): boolean {
  const normalizedTranscript = normalizePhrase(transcript);
  const normalizedPhrase = normalizePhrase(phrase);
  return Boolean(normalizedPhrase) && normalizedTranscript.includes(normalizedPhrase);
}

export function routeCommand(
  transcript: string, language: Language = "ta",
): SindhuCommand {
  const text = normalizePhrase(transcript);

  if (matchesEmergencyPhrase(transcript)) {
    return { kind: "emergency" };
  }

  if (
    text.includes("whatsapp") &&
    /(open|திற|திறந்து)/.test(text)
  ) {
    return { kind: "whatsapp-open" };
  }

  const whatsappMatch = transcript.match(
    /(?:whatsapp|வாட்ஸ்அப்)\s+(?:message|செய்தி)\s+(.+)/i,
  );

  if (whatsappMatch) {
    return {
      kind: "whatsapp-draft",
      message: cleanCapture(whatsappMatch[1]),
    };
  }

  if (
    text.includes("youtube") &&
    /(open|திற|திறந்து)/.test(text)
  ) {
    return { kind: "youtube-open" };
  }

  const youtubeMatch = transcript.match(
    /(?:youtube|யூடியூப்)\s+(?:search|தேடு|தேடவும்)\s+(.+)/i,
  );

  if (youtubeMatch) {
    return {
      kind: "youtube-search",
      query: cleanCapture(youtubeMatch[1]),
    };
  }

  const browserSearchMatch = transcript.match(
    /(?:google|browser|பிரௌசர்)\s+(?:search|தேடு|தேடவும்)\s+(.+)/i,
  );

  if (browserSearchMatch) {
    return {
      kind: "browser-search",
      query: cleanCapture(browserSearchMatch[1]),
    };
  }

  const browserOpenMatch = transcript.match(
    /(?:open|திற)\s+(https?:\/\/\S+|www\.\S+)/i,
  );

  if (browserOpenMatch) {
    return {
      kind: "browser-open",
      url: cleanCapture(browserOpenMatch[1]),
    };
  }

  const noteCreateMatch = transcript.match(
    /(?:save note|create note|குறிப்பு சேமி|குறிப்பு உருவாக்கு)\s+(.+)/i,
  );

  if (noteCreateMatch) {
    const content = cleanCapture(noteCreateMatch[1]);

    return {
      kind: "notes-create",
      title: content.slice(0, 60),
      content,
    };
  }

  if (
    /^(show notes|read notes|குறிப்புகள் காட்டு|குறிப்புகளை படி)$/.test(text)
  ) {
    return { kind: "notes-read" };
  }

  const noteDeleteMatch = transcript.match(/^(?:delete note|குறிப்பு நீக்கு)\s+(note-[a-z0-9-]+)$/i);
  if (noteDeleteMatch) {
    return { kind: "notes-delete", id: noteDeleteMatch[1] };
  }

  const noteUpdateMatch = transcript.match(/^(?:edit note|குறிப்பு திருத்து)\s+(note-[a-z0-9-]+)\s*\|\s*([^|]+)\s*\|\s*(.+)$/i);
  if (noteUpdateMatch) {
    return {
      kind: "notes-update",
      id: noteUpdateMatch[1],
      title: cleanCapture(noteUpdateMatch[2]),
      content: cleanCapture(noteUpdateMatch[3]),
    };
  }

  const navigationMatch = transcript.match(
    /(?:navigate to|directions to|செல்ல வழி|வழிகாட்டு)\s+(.+)/i,
  );

  if (navigationMatch) {
    return {
      kind: "navigate",
      destination: cleanCapture(navigationMatch[1]),
    };
  }

  const callMatch = transcript.match(
    /(?:call|dial|அழை|தொலைபேசி அழை)\s+([\d௦-௯+*# ()-]+)/i,
  );

  if (callMatch) {
    return {
      kind: "call",
      number: normalizeDigits(callMatch[1]).replace(/[\s()-]/g, ""),
    };
  }

  const mediaAction = parseMediaAction(transcript);

  if (mediaAction) {
    return { kind: "media-control", action: mediaAction };
  }

  if (/notification settings|அறிவிப்பு அமைப்புகள்/.test(text)) {
    return { kind: "notification-settings" };
  }

  if (/camera|கேமரா/.test(text)) {
    return { kind: "camera" };
  }

  if (/start travel|பயணம் தொடங்கு/.test(text)) {
    return { kind: "travel-start" };
  }

  if (/stop travel|பயணம் நிறுத்து/.test(text)) {
    return { kind: "travel-stop" };
  }

  if (/travel status|பயண நிலை/.test(text)) {
    return { kind: "travel-status" };
  }

  return {
    kind: "assistant-question",
    text: transcript.trim(),
  };
}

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

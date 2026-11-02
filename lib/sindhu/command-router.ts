import type { Language, MediaAction, SindhuCommand } from "./commands";

const TAMIL_DIGITS: Record<string, string> = {
  "௦": "0",
  "௧": "1",
  "௨": "2",
  "௩": "3",
  "௪": "4",
  "௫": "5",
  "௬": "6",
  "௭": "7",
  "௮": "8",
  "௯": "9",
};

function normalizeDigits(text: string): string {
  return Array.from(text, (character) => TAMIL_DIGITS[character] ?? character).join("");
}

function normalizePhrase(text: string): string {
  return normalizeDigits(text)
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[^\p{L}\p{N}+]+/gu, " ")
    .trim();
}

function cleanCapture(value: string): string {
  return value.replace(/[.,!?;:]+$/u, "").trim();
}

function parseMediaAction(text: string): MediaAction | null {
  const normalized = normalizePhrase(text);
  if (/^(play|resume|இயக்கு|தொடங்கு)(?: இசை| பாடல்)?$/u.test(normalized)) return "play";
  if (/^(pause|பாஸ்|நிறுத்து|இடைநிறுத்து)$/u.test(normalized)) return "pause";
  if (/^(next|skip|அடுத்து|அடுத்த பாடல்)$/u.test(normalized)) return "next";
  if (/^(previous|back|முந்தைய|முந்தைய பாடல்)$/u.test(normalized)) return "previous";
  if (/^(stop|முடக்கு|நிறுத்திவிடு)$/u.test(normalized)) return "stop";
  return null;
}

export function matchesEmergencyPhrase(transcript: string, configuredPhrase: string): boolean {
  const phrase = normalizePhrase(configuredPhrase);
  const heard = normalizePhrase(transcript);
  if (phrase.length < 5 || !heard) return false;
  return heard === phrase || ` ${heard} `.includes(` ${phrase} `);
}

export function routeCommand(transcript: string, _language: Language = "en"): SindhuCommand {
  const text = normalizeDigits(transcript).trim();
  const normalized = normalizePhrase(text);
  if (!normalized) return { kind: "assistant-question", text: "" };

  const emergency = /^(sindhu safety phrase|சிந்து பாதுகாப்பு சொல்)$/u.test(normalized);
  if (emergency) return { kind: "emergency" };

  if (/^(?:read|announce|செய்திகளை படி|அறிவிப்புகளை படி|notification settings)$/u.test(normalized)) {
    return { kind: "notification-settings" };
  }

  const mediaAction = parseMediaAction(text);
  if (mediaAction) return { kind: "media-control", action: mediaAction };

  const callMatch = text.match(/(?:^|\b)(?:call|dial|phone)\s+([+\d][+\d\s().-]{4,})$/iu);
  const tamilCallMatch = text.match(/(?:அழை|கால் பண்ணு|தொலைபேசி)\s*([+\d][+\d\s().-]{4,})$/u);
  const phone = callMatch?.[1] ?? tamilCallMatch?.[1];
  if (phone) {
    const number = phone.replace(/[^+\d]/g, "");
    if (number.replace(/\D/g, "").length >= 5) return { kind: "call", number };
  }

  const navigationMatch = text.match(/(?:directions? to|navigate to|route to|take me to|go to)\s+(.+)$/iu);
  const tamilNavigationMatch = text.match(/^(.+?)\s+(?:க்கு|க்குப்)\s*(?:வழி|வழிகாட்டு|செல்லும் வழி).*$/u);
  const destination = navigationMatch?.[1] ?? tamilNavigationMatch?.[1];
  if (destination) {
    const cleaned = cleanCapture(destination);
    if (cleaned) return { kind: "navigate", destination: cleaned };
  }

  if (/(?:open|launch)\s+(?:the\s+)?camera|(?:கேமரா|புகைப்படம்|படம்)\s*(?:திற|எடு|பிடி)/iu.test(text)) {
    return { kind: "camera" };
  }

  const whatsappMatch = text.match(/(?:whatsapp|வாட்ஸ்அப்|வாட்சப்).*?(?:message|say|reply|அனுப்பு|எழுது)\s+(.+)$/iu);
  if (whatsappMatch?.[1]) {
    return { kind: "whatsapp-draft", message: cleanCapture(whatsappMatch[1]) };
  }

  const youtubeMatch = text.match(/(?:youtube|யூடியூப்)\s+(?:(?:play|search|find|பாடு|தேடு)\s+)?(.+)$/iu);
  if (youtubeMatch?.[1]) {
    return { kind: "youtube-search", query: cleanCapture(youtubeMatch[1]) };
  }

  return { kind: "assistant-question", text };
}

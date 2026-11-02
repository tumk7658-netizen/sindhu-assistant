export type Language = "ta" | "en";

export type MediaAction = "play" | "pause" | "next" | "previous" | "stop";

export type SindhuCommand =
  | { kind: "call"; number: string }
  | { kind: "navigate"; destination: string }
  | { kind: "camera" }
  | { kind: "whatsapp-draft"; message: string }
  | { kind: "youtube-search"; query: string }
  | { kind: "media-control"; action: MediaAction }
  | { kind: "notification-settings" }
  | { kind: "emergency" }
  | { kind: "assistant-question"; text: string };

export type AssistantMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: number;
  language: Language;
};

export type Language = "ta" | "en";

export type MediaAction = "play" | "pause" | "next" | "previous" | "stop";

export type SindhuCommand =
  | { kind: "call"; number: string }
  | { kind: "navigate"; destination: string }
  | { kind: "travel-start" }
  | { kind: "travel-stop" }
  | { kind: "travel-status" }
  | { kind: "camera" }
  | { kind: "whatsapp-draft"; message: string }
  | { kind: "youtube-search"; query: string }
  | { kind: "media-control"; action: MediaAction }
  | { kind: "notification-settings" }
  | { kind: "emergency" }
  | { kind: "whatsapp-open" }
  | { kind: "youtube-open" }
  | { kind: "browser-search"; query: string }
  | { kind: "browser-open"; url: string }
  | { kind: "notes-create"; title: string; content: string }
  | { kind: "notes-read" }
  | { kind: "notes-update"; id: string; content: string; title?: string }
  | { kind: "notes-delete"; id: string }
  | { kind: "assistant-question"; text: string };

export type AssistantMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: number;
  language: Language;
};

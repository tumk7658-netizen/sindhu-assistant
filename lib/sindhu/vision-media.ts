// Pure validation helpers for Vision Intelligence (image and audio only; video is not supported).
export type VisionKind = "image" | "audio";

const IMAGE_MIME = ["image/jpeg", "image/png", "image/webp"];
const AUDIO_MIME = [
  "audio/mpeg", "audio/mp3", "audio/mp4", "audio/m4a", "audio/x-m4a", "audio/aac",
  "audio/wav", "audio/x-wav", "audio/ogg", "audio/webm", "audio/flac",
];
export const MAX_IMAGE_BYTES = 6_000_000; // ~8 MB base64, below the server limit of 9 MB
export const MAX_AUDIO_BYTES = 17_000_000; // ~23 MB base64, below the server limit of 24 MB

const EXT_MIME: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
  mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", wav: "audio/wav",
  ogg: "audio/ogg", oga: "audio/ogg", flac: "audio/flac", weba: "audio/webm",
};

export function resolveMime(mimeType: string | null | undefined, nameOrUri: string): string {
  const declared = (mimeType ?? "").toLowerCase().split(";")[0].trim();
  if (declared && declared !== "application/octet-stream") return declared;
  const ext = nameOrUri.toLowerCase().split("?")[0].split(".").pop() ?? "";
  return EXT_MIME[ext] ?? declared;
}

export type MediaCheck = { ok: true; kind: VisionKind; mimeType: string } | { ok: false; error: string };

export function checkVisionMedia(mimeType: string, sizeBytes: number | null | undefined): MediaCheck {
  const mime = mimeType.toLowerCase();
  if (mime.startsWith("video/")) return { ok: false, error: "வீடியோ ஆதரிக்கப்படவில்லை. படம் அல்லது ஆடியோ மட்டும் தேர்ந்தெடுக்கவும்." };
  const kind: VisionKind | null = IMAGE_MIME.includes(mime) ? "image" : AUDIO_MIME.includes(mime) ? "audio" : null;
  if (!kind) return { ok: false, error: "இந்த கோப்பு வகை ஆதரிக்கப்படவில்லை. JPEG, PNG, WebP படம் அல்லது ஆடியோ கோப்பைத் தேர்ந்தெடுக்கவும்." };
  const limit = kind === "image" ? MAX_IMAGE_BYTES : MAX_AUDIO_BYTES;
  if (typeof sizeBytes === "number" && sizeBytes > limit) return { ok: false, error: "கோப்பு மிகப் பெரியது." };
  return { ok: true, kind, mimeType: mime };
}

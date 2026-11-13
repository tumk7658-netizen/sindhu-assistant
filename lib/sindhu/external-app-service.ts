import { Linking } from "react-native";

async function openExternalUrl(url: string): Promise<string> {
  try {
    await Linking.openURL(url);
    return "செயல்பாடு திறக்கப்பட்டது.";
  } catch {
    return "இந்தச் செயலியைத் திறக்க முடியவில்லை. தேவையான செயலி நிறுவப்பட்டுள்ளதா எனச் சரிபார்க்கவும்.";
  }
}

function safeWebUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const normalized = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export async function openWhatsApp(): Promise<string> {
  return openExternalUrl("https://wa.me/");
}

export async function openWhatsAppDraft(message: string): Promise<string> {
  const text = message.trim();
  if (!text) return "WhatsApp செய்தி காலியாக உள்ளது.";

  const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
  return openExternalUrl(url);
}

export async function openYouTube(): Promise<string> {
  return openExternalUrl("https://www.youtube.com/");
}

export async function searchYouTube(query: string): Promise<string> {
  const text = query.trim();
  if (!text) return "YouTube தேடல் காலியாக உள்ளது.";

  const url =
    `https://www.youtube.com/results?search_query=${encodeURIComponent(text)}`;

  return openExternalUrl(url);
}

export async function openBrowser(url: string): Promise<string> {
  const safeUrl = safeWebUrl(url);
  if (!safeUrl) return "சரியான இணைய முகவரியை வழங்கவும்.";

  return openExternalUrl(safeUrl);
}

export async function searchBrowser(query: string): Promise<string> {
  const text = query.trim();
  if (!text) return "தேட வேண்டிய வார்த்தைகள் காலியாக உள்ளன.";

  const url =
    `https://www.google.com/search?q=${encodeURIComponent(text)}`;

  return openExternalUrl(url);
}

export async function navigateTo(destination: string): Promise<string> {
  const place = destination.trim();
  if (!place) return "செல்ல வேண்டிய இடத்தின் பெயரை வழங்கவும்.";

  const url =
    `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}`;

  return openExternalUrl(url);
}

export async function openPhoneDialer(number: string): Promise<string> {
  const cleaned = number.replace(/[^\d+*#]/g, "");

  if (!cleaned || cleaned.length < 3) {
    return "சரியான தொலைபேசி எண்ணை வழங்கவும்.";
  }

  return openExternalUrl(`tel:${cleaned}`);
}

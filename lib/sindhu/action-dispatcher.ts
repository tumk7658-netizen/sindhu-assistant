import type { SindhuCommand } from "./commands";
import { nativeSindhu } from "./android-bridge";
import { authorizeSindhuFamilyUiAction } from "./family-ui-controller";
import { loadSindhuAccessProfile, isMasterAccess } from "./family-access-service";
import type { SindhuFamilyUiCapability } from "./family-ui-contract";

import {
  navigateTo,
  openBrowser,
  openPhoneDialer,
  openWhatsApp,
  openWhatsAppDraft,
  openYouTube,
  searchBrowser,
  searchYouTube,
} from "./external-app-service";

import {
  createSindhuNote,
  deleteSindhuNote,
  listSindhuNotes,
  updateSindhuNote,
} from "./notes-storage";

export type SindhuActionResult = {
  success: boolean;
  message: string;
  data?: unknown;
};

function success(message: string, data?: unknown): SindhuActionResult {
  return { success: true, message, data };
}

function failure(message: string): SindhuActionResult {
  return { success: false, message };
}

export async function executeSindhuAction(
  command: SindhuCommand,
): Promise<SindhuActionResult> {
  try {
    let requiredCapability: SindhuFamilyUiCapability | null = null;

    switch (command.kind) {
    case "whatsapp-open":
    case "whatsapp-draft":
      requiredCapability = "whatsapp.open";
      break;
    case "youtube-open":
    case "youtube-search":
      requiredCapability = "youtube.open";
      break;
    case "browser-open":
    case "browser-search":
    case "navigate":
      requiredCapability = "browser.open";
      break;
    case "notes-create":
    case "notes-read":
    case "notes-update":
    case "notes-delete":
      requiredCapability = "notes.write";
      break;
    case "assistant-question":
      requiredCapability = "assistant.chat";
      break;
    case "call":
    case "media-control":
    case "camera":
    case "notification-settings":
    case "emergency":
    case "travel-start":
    case "travel-stop":
    case "travel-status":
      break;
  }

if (requiredCapability !== null) {
      const authorized = await authorizeSindhuFamilyUiAction(requiredCapability);
      if (authorized !== true) {
        // Master access is authorized by the primary command gate. The Family UI
        // boundary intentionally rejects non-family profiles, so do not apply it
        // as a second gate to an already authenticated Master.
        const profile = await loadSindhuAccessProfile();
        if (!isMasterAccess(profile)) {
          return failure("இந்தச் செயலுக்கு Family Access அனுமதி இல்லை.");
        }
      }
    }
    switch (command.kind) {
      case "whatsapp-open":
        return success(await openWhatsApp());

      case "whatsapp-draft":
        return success(await openWhatsAppDraft(command.message));

      case "youtube-open":
        return success(await openYouTube());

      case "youtube-search":
        return success(await searchYouTube(command.query));

      case "browser-open":
        return success(await openBrowser(command.url));

      case "browser-search":
        return success(await searchBrowser(command.query));

      case "navigate":
        return success(await navigateTo(command.destination));

      case "call":
        return success(await openPhoneDialer(command.number));

      case "notes-create": {
        const note = await createSindhuNote(
          command.title,
          command.content,
        );
        return success("குறிப்பு சாதனத்தில் சேமிக்கப்பட்டது.", note);
      }

      case "notes-read": {
        const notes = await listSindhuNotes();
        return success(
          notes.length
            ? `${notes.length} குறிப்புகள் கிடைத்துள்ளன.`
            : "இதுவரை குறிப்புகள் எதுவும் சேமிக்கப்படவில்லை.",
          notes,
        );
      }

      case "notes-update": {
        const note = await updateSindhuNote(
          command.id,
          command.content,
        );
        return success("குறிப்பு திருத்தப்பட்டது.", note);
      }

      case "notes-delete": {
        const deleted = await deleteSindhuNote(command.id);
        return deleted
          ? success("குறிப்பு நீக்கப்பட்டது.")
          : failure("நீக்க வேண்டிய குறிப்பு கிடைக்கவில்லை.");
      }

      case "media-control": {
        const sent = await nativeSindhu.sendMediaKey(command.action);
        return sent
          ? success("Android-க்கு media control கட்டளை அனுப்பப்பட்டது. செயலியின் media session அதை ஏற்றுக்கொண்டதா என்பதை சாதனத்தில் உறுதிப்படுத்த வேண்டும்.")
          : failure("Android media control கட்டளையை அனுப்ப முடியவில்லை.");
      }

      case "camera": {
        const opened = await nativeSindhu.openCamera();
        return opened
          ? success("Camera செயலி திறக்கப்பட்டது.")
          : failure("Camera செயலியைத் திறக்க முடியவில்லை.");
      }

      case "notification-settings":
        return failure(
          "Notification settings கட்டளைக்கான சாதன இணைப்பு இன்னும் செய்யப்படவில்லை.",
        );

      case "emergency":
        return failure(
          "Emergency கட்டளை தனிப்பட்ட பாதுகாப்பு நடைமுறையால் மட்டுமே செயல்படுத்தப்பட வேண்டும்.",
        );

      case "travel-start":
      case "travel-stop":
      case "travel-status":
      case "assistant-question":
        return failure(
          "இந்தக் கட்டளை தற்போதைய Assistant workflow மூலம் கையாளப்பட வேண்டும்.",
        );

      default: {
        const exhaustiveCheck: never = command;
        return failure("இந்தக் கட்டளை ஆதரிக்கப்படவில்லை.");
      }
    }
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "செயல்பாட்டை முடிக்க முடியவில்லை.";

    return failure(message);
  }
}

import type {
  SindhuFamilyUiCapability,
  SindhuFamilyUiFeature,
} from "./family-ui-contract";

export const FAMILY_UI_CAPABILITY_FEATURES: Record<
  SindhuFamilyUiCapability,
  SindhuFamilyUiFeature
> = {
  "assistant.chat": "assistant",
  "whatsapp.open": "whatsapp",
  "youtube.open": "youtube",
  "browser.open": "browser",
  "notes.read": "notes",
  "notes.write": "notes",
  "home_device.control": "homeDevices",
  "bike.supported_action": "bike",
};

export const FAMILY_UI_CAPABILITIES: readonly SindhuFamilyUiCapability[] = [
  "assistant.chat",
  "whatsapp.open",
  "youtube.open",
  "browser.open",
  "notes.read",
  "notes.write",
  "home_device.control",
  "bike.supported_action",
];

export function isFamilyUiCapability(
  value: string,
): value is SindhuFamilyUiCapability {
  return FAMILY_UI_CAPABILITIES.includes(value as SindhuFamilyUiCapability);
}

export function getFamilyUiFeatures(
  capabilities: readonly string[],
): SindhuFamilyUiFeature[] {
  const features = new Set<SindhuFamilyUiFeature>();

  for (const capability of capabilities) {
    if (isFamilyUiCapability(capability)) {
      features.add(FAMILY_UI_CAPABILITY_FEATURES[capability]);
    }
  }

  return [...features];
}

export function isFamilyFeatureVisible(
  features: readonly SindhuFamilyUiFeature[],
  feature: SindhuFamilyUiFeature,
): boolean {
  return features.includes(feature);
}

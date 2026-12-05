import * as SecureStore from "expo-secure-store";

const PRIMARY_USER_KEY = "xasi.primary-user.v1";

export type XasiPrimaryUser = {
  displayName: string;
  role: "primary";
  profileVersion: 1;
  createdAt: string;
};

const DEFAULT_PRIMARY_USER: XasiPrimaryUser = {
  displayName: "பாபு",
  role: "primary",
  profileVersion: 1,
  createdAt: "",
};

/**
 * Creates a local first-user profile once, then reuses it on this device.
 * This is personalization only; it never grants server admin/Master privileges.
 */
export async function loadOrCreateXasiPrimaryUser(): Promise<XasiPrimaryUser> {
  const stored = await SecureStore.getItemAsync(PRIMARY_USER_KEY);
  if (stored) {
    try {
      const parsed = JSON.parse(stored) as Partial<XasiPrimaryUser>;
      if (
        typeof parsed.displayName === "string" &&
        parsed.displayName.trim().length > 0 &&
        parsed.role === "primary" &&
        parsed.profileVersion === 1 &&
        typeof parsed.createdAt === "string"
      ) {
        return {
          displayName: parsed.displayName.trim(),
          role: "primary",
          profileVersion: 1,
          createdAt: parsed.createdAt,
        };
      }
    } catch {
      // Replace malformed local profile with a clean first-run profile.
    }
  }

  const profile: XasiPrimaryUser = {
    ...DEFAULT_PRIMARY_USER,
    createdAt: new Date().toISOString(),
  };
  await SecureStore.setItemAsync(PRIMARY_USER_KEY, JSON.stringify(profile));
  return profile;
}

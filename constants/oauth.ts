import * as Linking from "expo-linking";
import Constants from "expo-constants";
import * as ReactNative from "react-native";

// Stable production endpoint for the first-party XASI backend.
export const API_BASE_URL =
  "https://sindhu-backend-production.up.railway.app";

const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, string | undefined>;
const env = {
  portal: extra.oauthPortalUrl ?? process.env.EXPO_PUBLIC_OAUTH_PORTAL_URL ?? API_BASE_URL,
  server: extra.oauthServerUrl ?? process.env.EXPO_PUBLIC_OAUTH_SERVER_URL ?? API_BASE_URL,
  appId: "xasi-android",
  ownerId: process.env.EXPO_PUBLIC_OWNER_OPEN_ID ?? "",
  ownerName: process.env.EXPO_PUBLIC_OWNER_NAME ?? "",
  apiBaseUrl: API_BASE_URL,
  deepLinkScheme: "xasi",
};

export const OAUTH_PORTAL_URL = env.portal;
export const OAUTH_SERVER_URL = env.server;
export const APP_ID = env.appId;
export const OWNER_OPEN_ID = env.ownerId;
export const OWNER_NAME = env.ownerName;

export function getApiBaseUrl(): string {
  return env.apiBaseUrl;
}

export const SESSION_TOKEN_KEY = "xasi_access_token";
export const USER_INFO_KEY = "xasi_user_info";

export const getRedirectUri = () =>
  ReactNative.Platform.OS === "web"
    ? `${getApiBaseUrl()}/api/oauth/callback`
    : Linking.createURL("/oauth/callback", { scheme: env.deepLinkScheme });

export const getLoginUrl = () => {
  throw new Error("Use XASI account login; the legacy Manus OAuth portal is disabled.");
};

export async function startOAuthLogin(): Promise<string | null> {
  throw new Error("Use XASI account login; legacy Manus OAuth is disabled.");
}

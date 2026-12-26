import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import * as Linking from "expo-linking";
import { SESSION_TOKEN_KEY, USER_INFO_KEY, getApiBaseUrl } from "@/constants/oauth";

export type User = {
  id: number;
  openId: string;
  name: string | null;
  email: string | null;
  loginMethod: string | null;
  lastSignedIn: Date;
};

export async function getSessionToken(): Promise<string | null> {
  try {
    // Web platform uses cookie-based auth, no manual token management needed
    if (Platform.OS === "web") {
      console.log("[Auth] Web platform uses cookie-based auth, skipping token retrieval");
      return null;
    }

    // Use SecureStore for native
    console.log("[Auth] Getting session token...");
    const token = await SecureStore.getItemAsync(SESSION_TOKEN_KEY);
    return token;
  } catch {
    console.error("[Auth] Failed to get session token");
    return null;
  }
}

export async function setSessionToken(token: string): Promise<void> {
  try {
    // Web platform uses cookie-based auth, no manual token management needed
    if (Platform.OS === "web") {
      console.log("[Auth] Web platform uses cookie-based auth, skipping token storage");
      return;
    }

    // Use SecureStore for native
    console.log("[Auth] Setting session token...");
    await SecureStore.setItemAsync(SESSION_TOKEN_KEY, token);
    console.log("[Auth] Session token stored in SecureStore successfully");
  } catch (error) {
    console.error("[Auth] Failed to set session token");
    throw error;
  }
}

export async function removeSessionToken(): Promise<void> {
  try {
    // Web platform uses cookie-based auth, logout is handled by server clearing cookie
    if (Platform.OS === "web") {
      console.log("[Auth] Web platform uses cookie-based auth, skipping token removal");
      return;
    }

    // Use SecureStore for native
    console.log("[Auth] Removing session token...");
    await SecureStore.deleteItemAsync(SESSION_TOKEN_KEY);
    console.log("[Auth] Session token removed from SecureStore successfully");
  } catch {
    console.error("[Auth] Failed to remove session token");
  }
}

export async function getUserInfo(): Promise<User | null> {
  try {
    console.log("[Auth] Getting user info...");

    let info: string | null = null;
    if (Platform.OS === "web") {
      // Use localStorage for web
      info = window.localStorage.getItem(USER_INFO_KEY);
    } else {
      // Use SecureStore for native
      info = await SecureStore.getItemAsync(USER_INFO_KEY);
    }

    if (!info) {
      console.log("[Auth] No user info found");
      return null;
    }
    const user = JSON.parse(info);
    console.log("[Auth] User info retrieved");
    return user;
  } catch {
    console.error("[Auth] Failed to get user info");
    return null;
  }
}

export async function setUserInfo(user: User): Promise<void> {
  try {
    console.log("[Auth] Setting user info...");

    if (Platform.OS === "web") {
      // Use localStorage for web
      window.localStorage.setItem(USER_INFO_KEY, JSON.stringify(user));
      console.log("[Auth] User info stored in localStorage successfully");
      return;
    }

    // Use SecureStore for native
    await SecureStore.setItemAsync(USER_INFO_KEY, JSON.stringify(user));
    console.log("[Auth] User info stored in SecureStore successfully");
  } catch {
    console.error("[Auth] Failed to set user info");
  }
}

export async function clearUserInfo(): Promise<void> {
  try {
    if (Platform.OS === "web") {
      // Use localStorage for web
      window.localStorage.removeItem(USER_INFO_KEY);
      return;
    }

    // Use SecureStore for native
    await SecureStore.deleteItemAsync(USER_INFO_KEY);
  } catch {
    console.error("[Auth] Failed to clear user info");
  }
}


export type XasiAccount = { id: string; email: string };
export type XasiSession = { accessToken: string; refreshToken: string; expiresIn: number; user: XasiAccount };
const XASI_REFRESH_TOKEN_KEY = "xasi_refresh_token";

async function xasiAuthRequest(path: string, email: string, password: string): Promise<XasiSession> {
  const response = await fetch(getApiBaseUrl() + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
  });
  const payload = await response.json() as XasiSession & { error?: string };
  if (!response.ok) throw new Error(payload.error || "Account request failed (" + response.status + ")");
  await SecureStore.setItemAsync(SESSION_TOKEN_KEY, payload.accessToken);
  await SecureStore.setItemAsync(XASI_REFRESH_TOKEN_KEY, payload.refreshToken);
  await SecureStore.setItemAsync(USER_INFO_KEY, JSON.stringify(payload.user));
  return payload;
}

export const xasiRegister = (email: string, password: string) => xasiAuthRequest("/api/auth/register", email, password);
export const xasiLogin = (email: string, password: string) => xasiAuthRequest("/api/auth/login", email, password);

export async function xasiGetMe(): Promise<XasiAccount> {
  const token = await getSessionToken();
  if (!token) throw new Error("Sign in first.");
  const response = await fetch(getApiBaseUrl() + "/api/auth/me", { headers: { Authorization: "Bearer " + token } });
  const payload = await response.json() as { user?: XasiAccount; error?: string };
  if (!response.ok || !payload.user) throw new Error(payload.error || "Session check failed.");
  return payload.user;
}

export async function xasiRefreshSession(): Promise<void> {
  const refreshToken = await SecureStore.getItemAsync(XASI_REFRESH_TOKEN_KEY);
  if (!refreshToken) throw new Error("No refresh session is stored.");
  const response = await fetch(getApiBaseUrl() + "/api/auth/refresh", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });
  const payload = await response.json() as XasiSession & { error?: string };
  if (!response.ok) throw new Error(payload.error || "Session refresh failed.");
  await SecureStore.setItemAsync(SESSION_TOKEN_KEY, payload.accessToken);
  await SecureStore.setItemAsync(XASI_REFRESH_TOKEN_KEY, payload.refreshToken);
}

export async function xasiLogout(): Promise<void> {
  const refreshToken = await SecureStore.getItemAsync(XASI_REFRESH_TOKEN_KEY);
  if (refreshToken) {
    await fetch(getApiBaseUrl() + "/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
  }
  await SecureStore.deleteItemAsync(SESSION_TOKEN_KEY);
  await SecureStore.deleteItemAsync(XASI_REFRESH_TOKEN_KEY);
  await SecureStore.deleteItemAsync(USER_INFO_KEY);
}

 
const XASI_OAUTH_STATE_KEY = "xasi_oauth_state";
const XASI_OAUTH_VERIFIER_KEY = "xasi_oauth_verifier";
const XASI_REDIRECT_URI = "xasi://oauth/callback";

function base64Url(bytes: Uint8Array): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let output = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const hasB = i + 1 < bytes.length;
    const hasC = i + 2 < bytes.length;
    const b = hasB ? bytes[i + 1] : 0;
    const d = hasC ? bytes[i + 2] : 0;
    output += alphabet[a >> 2];
    output += alphabet[((a & 3) << 4) | (b >> 4)];
    output += hasB ? alphabet[((b & 15) << 2) | (d >> 6)] : "=";
    output += hasC ? alphabet[d & 63] : "=";
  }
  return output.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function secureRandomToken(): string {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi?.getRandomValues) throw new Error("Secure random generator is unavailable on this Android build.");
  return base64Url(cryptoApi.getRandomValues(new Uint8Array(32)));
}

export async function xasiStartOAuthLogin(): Promise<void> {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi?.subtle?.digest) throw new Error("Secure SHA-256 support is unavailable on this Android build.");
  const verifier = secureRandomToken() + secureRandomToken();
  const digest = await cryptoApi.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const challenge = base64Url(new Uint8Array(digest));
  const state = secureRandomToken();
  await SecureStore.setItemAsync(XASI_OAUTH_STATE_KEY, state);
  await SecureStore.setItemAsync(XASI_OAUTH_VERIFIER_KEY, verifier);
  const url = new URL(getApiBaseUrl() + "/oauth/authorize");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", "xasi-android");
  url.searchParams.set("redirect_uri", XASI_REDIRECT_URI);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("state", state);
  await Linking.openURL(url.toString());
}

export async function xasiHandleOAuthCallback(url: string): Promise<void> {
  const callback = new URL(url);
  if (callback.protocol !== "xasi:" || callback.hostname !== "oauth" || callback.pathname !== "/callback") return;
  const code = callback.searchParams.get("code");
  const state = callback.searchParams.get("state");
  const expectedState = await SecureStore.getItemAsync(XASI_OAUTH_STATE_KEY);
  const verifier = await SecureStore.getItemAsync(XASI_OAUTH_VERIFIER_KEY);
  if (!code || !state || !expectedState || state !== expectedState || !verifier) {
    throw new Error("OAuth state validation failed. Please start sign-in again.");
  }
  const response = await fetch(getApiBaseUrl() + "/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "authorization_code",
      code,
      client_id: "xasi-android",
      redirect_uri: XASI_REDIRECT_URI,
      code_verifier: verifier
    })
  });
  const payload = await response.json() as { access_token?: string; refresh_token?: string; error?: string };
  if (!response.ok || !payload.access_token || !payload.refresh_token) {
    throw new Error(payload.error || "XASI OAuth token exchange failed.");
  }
  await SecureStore.setItemAsync(SESSION_TOKEN_KEY, payload.access_token);
  await SecureStore.setItemAsync(XASI_REFRESH_TOKEN_KEY, payload.refresh_token);
  await SecureStore.deleteItemAsync(XASI_OAUTH_STATE_KEY);
  await SecureStore.deleteItemAsync(XASI_OAUTH_VERIFIER_KEY);
}

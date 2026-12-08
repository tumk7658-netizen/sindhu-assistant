import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { SESSION_TOKEN_KEY, USER_INFO_KEY } from "@/constants/oauth";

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

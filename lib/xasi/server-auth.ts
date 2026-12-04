import * as Linking from "expo-linking";
import { startOAuthLogin } from "@/constants/oauth";
import { exchangeOAuthCode } from "@/lib/_core/api";
import { clearUserInfo, removeSessionToken, setSessionToken, setUserInfo, type User } from "@/lib/_core/auth";
import { getMe } from "@/lib/_core/api";

let callbackInFlight = false;

export async function beginXasiServerLogin(): Promise<void> {
  await startOAuthLogin();
}

export async function handleXasiOAuthCallback(url: string): Promise<boolean> {
  if (callbackInFlight) return false;
  callbackInFlight = true;
  try {
    const parsed = Linking.parse(url);
    const code = typeof parsed.queryParams?.code === "string" ? parsed.queryParams.code : null;
    const state = typeof parsed.queryParams?.state === "string" ? parsed.queryParams.state : null;
    const error = typeof parsed.queryParams?.error === "string" ? parsed.queryParams.error : null;
    if (error) throw new Error("OAuth provider rejected the sign-in request.");
    if (!code || !state) return false;

    const result = await exchangeOAuthCode(code, state);
    if (!result.sessionToken || !result.user?.openId || typeof result.user?.id !== "number") {
      throw new Error("The server returned an incomplete authenticated user profile.");
    }

    await setSessionToken(result.sessionToken);
    const user: User = {
      id: result.user.id,
      openId: result.user.openId,
      name: result.user.name ?? null,
      email: result.user.email ?? null,
      loginMethod: result.user.loginMethod ?? null,
      lastSignedIn: new Date(result.user.lastSignedIn ?? Date.now()),
    };
    await setUserInfo(user);
    const verified = await getMe();
    if (!verified || verified.openId !== user.openId) {
      await removeSessionToken();
      await clearUserInfo();
      throw new Error("Server session verification failed after OAuth sign-in.");
    }
    return true;
  } finally {
    callbackInFlight = false;
  }
}

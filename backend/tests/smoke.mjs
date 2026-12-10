import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";

const base = process.env.XASI_TEST_URL || "http://127.0.0.1:8080";
const email = "xasi-ci-" + randomBytes(8).toString("hex") + "@example.test";
const password = "Xasi-Test-" + randomBytes(12).toString("base64url") + "9!";
const json = async (path, options = {}) => {
  const response = await fetch(base + path, options);
  const data = response.status === 204 ? null : await response.json();
  return { response, data };
};
const post = (path, body, headers = {}) => json(path, {
  method: "POST",
  headers: { "Content-Type": "application/json", ...headers },
  body: JSON.stringify(body)
});

const registered = await post("/api/auth/register", { email, password });
assert.equal(registered.response.status, 200, JSON.stringify(registered.data));
assert.ok(registered.data.accessToken && registered.data.refreshToken, "register must issue a session");

const me = await json("/api/auth/me", { headers: { Authorization: "Bearer " + registered.data.accessToken } });
assert.equal(me.response.status, 200);
assert.equal(me.data.user.email, email);


const liveUnauthenticated = await post("/api/sindhu/live-token", {});\nassert.equal(liveUnauthenticated.response.status, 401, "Gemini Live token must require authentication");\nconst aiUnauthenticated = await json("/api/sindhu/status");
assert.equal(aiUnauthenticated.response.status, 401, "AI status must require authentication");
const aiStatus = await json("/api/sindhu/status", {
  headers: { Authorization: "Bearer " + registered.data.accessToken }
});
assert.equal(aiStatus.response.status, 200);
assert.equal(aiStatus.data.paidFallbackEnabled, false, "paid fallback must remain disabled");
assert.equal(aiStatus.data.offlineGeneralLLMAvailable, false, "do not claim an unintegrated local LLM");
assert.ok(!("apiKey" in aiStatus.data) && !("secret" in aiStatus.data), "AI status must never expose secrets");

const loggedIn = await post("/api/auth/login", { email, password });
assert.equal(loggedIn.response.status, 200);
assert.ok(loggedIn.data.accessToken && loggedIn.data.refreshToken);

const refreshed = await post("/api/auth/refresh", { refreshToken: loggedIn.data.refreshToken });
assert.equal(refreshed.response.status, 200);
assert.ok(refreshed.data.refreshToken);
const replay = await post("/api/auth/refresh", { refreshToken: loggedIn.data.refreshToken });
assert.equal(replay.response.status, 401, "refresh token rotation must invalidate the old token");

const loggedOut = await post("/api/auth/logout", { refreshToken: refreshed.data.refreshToken });
assert.equal(loggedOut.response.status, 204);
const afterLogout = await post("/api/auth/refresh", { refreshToken: refreshed.data.refreshToken });
assert.equal(afterLogout.response.status, 401);

const verifier = randomBytes(32).toString("base64url") + randomBytes(32).toString("base64url");
const challenge = createHash("sha256").update(verifier).digest("base64url");
const state = randomBytes(24).toString("base64url");
const redirectUri = "xasi://oauth/callback";
const authorize = new URL(base + "/oauth/authorize");
authorize.searchParams.set("response_type", "code");
authorize.searchParams.set("client_id", "xasi-android");
authorize.searchParams.set("redirect_uri", redirectUri);
authorize.searchParams.set("code_challenge", challenge);
authorize.searchParams.set("code_challenge_method", "S256");
authorize.searchParams.set("state", state);

const portalLogin = await post("/portal/session", {
  email, password, returnTo: authorize.toString()
});
assert.equal(portalLogin.response.status, 200, JSON.stringify(portalLogin.data));
const cookie = portalLogin.response.headers.get("set-cookie")?.split(";")[0];
assert.ok(cookie, "portal must set an HttpOnly session cookie");

const authorized = await fetch(authorize.toString(), { headers: { Cookie: cookie }, redirect: "manual" });
assert.equal(authorized.status, 302);
const callback = new URL(authorized.headers.get("location"));
assert.equal(callback.protocol, "xasi:");
assert.equal(callback.searchParams.get("state"), state);
const code = callback.searchParams.get("code");
assert.ok(code, "OAuth authorization must issue a code");

const token = await post("/oauth/token", {
  grant_type: "authorization_code", code, client_id: "xasi-android",
  redirect_uri: redirectUri, code_verifier: verifier
});
assert.equal(token.response.status, 200, JSON.stringify(token.data));
assert.ok(token.data.access_token && token.data.refresh_token, "OAuth must issue access and refresh tokens");

const oauthMe = await json("/api/auth/me", { headers: { Authorization: "Bearer " + token.data.access_token } });
assert.equal(oauthMe.response.status, 200);
assert.equal(oauthMe.data.user.email, email);

const reusedCode = await post("/oauth/token", {
  grant_type: "authorization_code", code, client_id: "xasi-android",
  redirect_uri: redirectUri, code_verifier: verifier
});
assert.equal(reusedCode.response.status, 400, "OAuth authorization code must be single-use");

console.log("PASS: register, login, /me session, refresh rotation, logout, OAuth PKCE, one-time code exchange and protected Gemini Live token endpoint");

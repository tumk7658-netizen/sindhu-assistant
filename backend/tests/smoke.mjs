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

console.log("PASS: register, login, /me session, refresh rotation, logout, OAuth PKCE and one-time code exchange");

// Media / Creative / access-control regression checks (do not need an AI provider).
const authHeader = { Authorization: "Bearer " + token.data.access_token };
const noAuthVision = await post("/api/sindhu/vision", { kind: "image", data: "x".repeat(200), mimeType: "image/png" });
assert.equal(noAuthVision.response.status, 401, "vision requires sign-in");
const video = await post("/api/sindhu/vision", { kind: "image", data: "x".repeat(200), mimeType: "video/mp4" }, authHeader);
assert.equal(video.response.status, 400, "video must be rejected");
const badKind = await post("/api/sindhu/vision", { kind: "video", data: "x".repeat(200), mimeType: "video/mp4" }, authHeader);
assert.equal(badKind.response.status, 400, "video kind must be rejected");
const bigBody = await post("/api/sindhu/vision", { kind: "image", data: "A".repeat(200_000), mimeType: "image/png" }, authHeader);
assert.ok([200, 502, 503, 504].includes(bigBody.response.status), "large image bodies must pass the body limit, got " + bigBody.response.status);
const images = await json("/api/sindhu/creative/images", { headers: authHeader });
assert.equal(images.response.status, 200);
assert.deepEqual(images.data.images, []);
const missing = await json("/api/sindhu/creative/images/00000000-0000-4000-8000-000000000000", { headers: authHeader });
assert.equal(missing.response.status, 404);
const access = await json("/api/sindhu/access", { headers: authHeader });
assert.equal(access.response.status, 200);
assert.equal(access.data.role, "family", "non-owner accounts must never be owner");
console.log("media smoke checks passed");

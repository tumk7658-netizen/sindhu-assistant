import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { pool } from "./db.js";
import { config } from "./config.js";
import { createAccessToken, hashToken, newOpaqueToken, readAccessToken } from "./security.js";

export const oauthRouter = Router();
const registeredRedirects = new Set(config.oauthRedirectUris);

function cookieValue(header: string | undefined, name: string): string | undefined {
  return header?.split(";").map(v => v.trim()).find(v => v.startsWith(name + "="))?.slice(name.length + 1);
}

oauthRouter.get("/authorize", async (req, res) => {
  const query = z.object({
    response_type: z.literal("code"),
    client_id: z.literal(config.OAUTH_CLIENT_ID),
    redirect_uri: z.string().url(),
    code_challenge: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
    code_challenge_method: z.literal("S256"),
    state: z.string().min(16).max(512)
  }).safeParse(req.query);
  if (!query.success || !registeredRedirects.has(query.data.redirect_uri)) return res.status(400).json({ error: "invalid_request" });

  const rawCookie = cookieValue(req.headers.cookie, "xasi_portal_session");
  if (!rawCookie) {
    return res.redirect(302, `/login?returnTo=${encodeURIComponent(req.originalUrl)}`);
  }
  try {
    const user = await readAccessToken(decodeURIComponent(rawCookie));
    const code = randomBytes(32).toString("base64url");
    await pool.query(
      "INSERT INTO oauth_authorization_codes (code_hash, user_id, client_id, redirect_uri, code_challenge, expires_at) VALUES ($1, $2, $3, $4, $5, now() + interval '5 minutes')",
      [hashToken(code), user.userId, config.OAUTH_CLIENT_ID, query.data.redirect_uri, query.data.code_challenge]
    );
    const target = new URL(query.data.redirect_uri);
    target.searchParams.set("code", code);
    target.searchParams.set("state", query.data.state);
    return res.redirect(302, target.toString());
  } catch {
    res.clearCookie("xasi_portal_session", { path: "/" });
    return res.redirect(302, `/login?returnTo=${encodeURIComponent(req.originalUrl)}`);
  }
});

oauthRouter.post("/token", async (req, res, next) => {
  try {
    const input = z.object({
      grant_type: z.literal("authorization_code"),
      code: z.string().min(32),
      client_id: z.literal(config.OAUTH_CLIENT_ID),
      redirect_uri: z.string().url(),
      code_verifier: z.string().regex(/^[A-Za-z0-9._~-]{43,128}$/)
    }).safeParse(req.body);
    if (!input.success || !registeredRedirects.has(input.data.redirect_uri)) return res.status(400).json({ error: "invalid_request" });

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        "SELECT id, user_id, redirect_uri, code_challenge FROM oauth_authorization_codes WHERE code_hash = $1 AND client_id = $2 AND expires_at > now() AND consumed_at IS NULL FOR UPDATE",
        [hashToken(input.data.code), config.OAUTH_CLIENT_ID]
      );
      const row = result.rows[0];
      if (!row || row.redirect_uri !== input.data.redirect_uri) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "invalid_grant" });
      }
      const calculated = createHash("sha256").update(input.data.code_verifier).digest("base64url");
      const expected = Buffer.from(row.code_challenge);
      const actual = Buffer.from(calculated);
      if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "invalid_grant" });
      }
      await client.query("UPDATE oauth_authorization_codes SET consumed_at = now() WHERE id = $1", [row.id]);
      const userResult = await client.query("SELECT email FROM users WHERE id = $1", [row.user_id]);
      if (!userResult.rowCount) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "invalid_grant" });
      }
      const refreshToken = newOpaqueToken();
      const refreshExpiresAt = new Date(Date.now() + config.REFRESH_TOKEN_TTL_DAYS * 86400_000);
      await client.query(
        "INSERT INTO refresh_sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)",
        [row.user_id, hashToken(refreshToken), refreshExpiresAt]
      );
      await client.query("COMMIT");
      return res.json({
        access_token: await createAccessToken(row.user_id, userResult.rows[0].email),
        refresh_token: refreshToken,
        refresh_expires_at: refreshExpiresAt.toISOString(),
        token_type: "Bearer",
        expires_in: config.ACCESS_TOKEN_TTL_SECONDS
      });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally { client.release(); }
  } catch (error) { next(error); }
});

import { Router } from "express";
import { z } from "zod";
import { pool } from "./db.js";
import { config } from "./config.js";
import { createAccessToken, hashPassword, hashToken, newOpaqueToken, readAccessToken, verifyPassword } from "./security.js";

export const authRouter = Router();

authRouter.get("/me", async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) return res.status(401).json({ error: "Not authenticated." });
    let identity: { userId: string; email: string };
    try { identity = await readAccessToken(header.slice(7).trim()); }
    catch { return res.status(401).json({ error: "Session expired." }); }
    const result = await pool.query("SELECT id, email FROM users WHERE id = $1 LIMIT 1", [identity.userId]);
    if (!result.rowCount) return res.status(401).json({ error: "Account no longer exists." });
    return res.json({ user: { id: result.rows[0].id, email: result.rows[0].email } });
  } catch (error) { next(error); }
});

const credentials = z.object({
  email: z.string().trim().email().max(254).transform(v => v.toLowerCase()),
  password: z.string().min(10).max(128)
});

async function issueSession(userId: string, email: string, res: import("express").Response) {
  const refreshToken = newOpaqueToken();
  const expiresAt = new Date(Date.now() + config.REFRESH_TOKEN_TTL_DAYS * 86400_000);
  await pool.query(
    "INSERT INTO refresh_sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)",
    [userId, hashToken(refreshToken), expiresAt]
  );
  res.status(200).json({
    accessToken: await createAccessToken(userId, email),
    tokenType: "Bearer",
    expiresIn: config.ACCESS_TOKEN_TTL_SECONDS,
    refreshToken,
    refreshExpiresAt: expiresAt.toISOString(),
    user: { id: userId, email }
  });
}

authRouter.post("/register", async (req, res, next) => {
  try {
    const parsed = credentials.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid email or password. Password must be 10–128 characters." });
    const passwordHash = await hashPassword(parsed.data.password);
    const result = await pool.query(
      "INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email",
      [parsed.data.email, passwordHash]
    );
    await issueSession(result.rows[0].id, result.rows[0].email, res);
  } catch (error: any) {
    if (error?.code === "23505") return res.status(409).json({ error: "An account with this email already exists." });
    next(error);
  }
});

authRouter.post("/login", async (req, res, next) => {
  try {
    const parsed = credentials.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid email or password." });
    const result = await pool.query(
      "SELECT id, email, password_hash FROM users WHERE email = $1 LIMIT 1",
      [parsed.data.email]
    );
    const user = result.rows[0];
    if (!user || !(await verifyPassword(parsed.data.password, user.password_hash))) {
      return res.status(401).json({ error: "Invalid email or password." });
    }
    await issueSession(user.id, user.email, res);
  } catch (error) { next(error); }
});

authRouter.post("/refresh", async (req, res, next) => {
  try {
    const token = z.string().min(32).safeParse(req.body?.refreshToken);
    if (!token.success) return res.status(400).json({ error: "Refresh token is required." });
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const found = await client.query(
        "SELECT s.id, s.user_id, u.email FROM refresh_sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now() AND s.revoked_at IS NULL FOR UPDATE",
        [hashToken(token.data)]
      );
      if (!found.rowCount) {
        await client.query("ROLLBACK");
        return res.status(401).json({ error: "Refresh token is invalid or expired." });
      }
      await client.query("UPDATE refresh_sessions SET revoked_at = now() WHERE id = $1", [found.rows[0].id]);
      const replacement = newOpaqueToken();
      const expiresAt = new Date(Date.now() + config.REFRESH_TOKEN_TTL_DAYS * 86400_000);
      await client.query(
        "INSERT INTO refresh_sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)",
        [found.rows[0].user_id, hashToken(replacement), expiresAt]
      );
      await client.query("COMMIT");
      res.json({
        accessToken: await createAccessToken(found.rows[0].user_id, found.rows[0].email),
        tokenType: "Bearer",
        expiresIn: config.ACCESS_TOKEN_TTL_SECONDS,
        refreshToken: replacement,
        refreshExpiresAt: expiresAt.toISOString(),
        user: { id: found.rows[0].user_id, email: found.rows[0].email }
      });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally { client.release(); }
  } catch (error) { next(error); }
});

authRouter.post("/logout", async (req, res, next) => {
  try {
    const token = z.string().min(32).safeParse(req.body?.refreshToken);
    if (token.success) {
      await pool.query("UPDATE refresh_sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL", [hashToken(token.data)]);
    }
    res.status(204).end();
  } catch (error) { next(error); }
});

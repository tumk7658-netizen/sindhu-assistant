import { Router } from "express";
import { z } from "zod";
import { pool } from "./db.js";
import { config } from "./config.js";
import { createAccessToken, hashPassword, verifyPassword } from "./security.js";

export const portalRouter = Router();

const loginInput = z.object({
  email: z.string().trim().email().max(254).transform(v => v.toLowerCase()),
  password: z.string().min(1).max(128),
  returnTo: z.string().url()
});

function setPortalSession(res: import("express").Response, token: string) {
  res.cookie("xasi_portal_session", token, {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: config.ACCESS_TOKEN_TTL_SECONDS * 1000
  });
}

portalRouter.post("/session", async (req, res, next) => {
  try {
    const input = loginInput.safeParse(req.body);
    if (!input.success) return res.status(400).json({ error: "Invalid login request." });
    const result = await pool.query("SELECT id, email, password_hash FROM users WHERE email = $1 LIMIT 1", [input.data.email]);
    const user = result.rows[0];
    if (!user || !(await verifyPassword(input.data.password, user.password_hash))) {
      return res.status(401).json({ error: "Email or password is incorrect." });
    }
    setPortalSession(res, await createAccessToken(user.id, user.email));
    res.json({ redirectTo: input.data.returnTo });
  } catch (error) { next(error); }
});

portalRouter.post("/register", async (req, res, next) => {
  try {
    const input = loginInput.safeParse(req.body);
    if (!input.success || input.data.password.length < 10) {
      return res.status(400).json({ error: "Use a valid email and a password of at least 10 characters." });
    }
    const passwordHash = await hashPassword(input.data.password);
    const result = await pool.query(
      "INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email",
      [input.data.email, passwordHash]
    );
    setPortalSession(res, await createAccessToken(result.rows[0].id, result.rows[0].email));
    res.status(201).json({ redirectTo: input.data.returnTo });
  } catch (error: any) {
    if (error?.code === "23505") return res.status(409).json({ error: "An account with this email already exists." });
    next(error);
  }
});

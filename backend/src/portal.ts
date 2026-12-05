import { Router } from "express";
import { z } from "zod";
import { pool } from "./db.js";
import { config } from "./config.js";
import { createAccessToken, verifyPassword } from "./security.js";

export const portalRouter = Router();

portalRouter.post("/session", async (req, res, next) => {
  try {
    const input = z.object({ email: z.string().email().max(254).transform(v => v.toLowerCase()), password: z.string().min(1).max(128), returnTo: z.string().url() }).safeParse(req.body);
    if (!input.success) return res.status(400).json({ error: "Invalid login request." });
    const userResult = await pool.query("SELECT id, email, password_hash FROM users WHERE email = $1 LIMIT 1", [input.data.email]);
    const user = userResult.rows[0];
    if (!user || !(await verifyPassword(input.data.password, user.password_hash))) {
      return res.status(401).json({ error: "Email or password is incorrect." });
    }
    const token = await createAccessToken(user.id, user.email);
    res.cookie("xasi_portal_session", token, {
      httpOnly: true,
      secure: config.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: config.ACCESS_TOKEN_TTL_SECONDS * 1000
    });
    res.json({ redirectTo: input.data.returnTo });
  } catch (error) { next(error); }
});

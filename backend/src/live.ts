import { Router } from "express";
import type { Request, Response } from "express";
import { config } from "./config.js";
import { readAccessToken } from "./security.js";

export const liveRouter = Router();

async function requireSession(req: Request, res: Response) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Sign in to start XASI Live Voice.", code: "AUTH_REQUIRED" });
    return false;
  }
  try {
    await readAccessToken(auth.slice(7).trim());
    return true;
  } catch {
    res.status(401).json({ error: "Session expired. Sign in again.", code: "SESSION_EXPIRED" });
    return false;
  }
}

// Never ship GEMINI_API_KEY to Android. This endpoint issues a short-lived,
// single-use token constrained to the selected Live model and audio-only output.
liveRouter.post("/live-token", async (req, res) => {
  if (!(await requireSession(req, res))) return;
  if (!config.GEMINI_API_KEY) {
    return res.status(503).json({
      error: "Gemini Live is not configured on the XASI server.",
      code: "GEMINI_LIVE_NOT_CONFIGURED"
    });
  }

  const now = Date.now();
  const expireTime = new Date(now + 5 * 60 * 1000).toISOString();
  const newSessionExpireTime = new Date(now + 15 * 60 * 1000).toISOString();
  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1alpha/auth_tokens", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": config.GEMINI_API_KEY
      },
      body: JSON.stringify({
        uses: 1,
        expireTime,
        newSessionExpireTime,
        liveConnectConstraints: {
          model: "models/" + config.GEMINI_LIVE_MODEL,
          config: {
            responseModalities: ["AUDIO"],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction: {
              parts: [{
                text: "You are XASI, a voice-first personal assistant. Speak naturally in Tamil or Tamil-English matching the user. Keep replies concise and conversational. Yield immediately when the user interrupts."
              }]
            },
            sessionResumption: {}
          }
        }
      }),
      signal: AbortSignal.timeout(15000)
    });
    if (response.status === 429) {
      return res.status(429).json({ error: "Gemini Live free quota is currently exhausted.", code: "GEMINI_LIVE_QUOTA" });
    }
    if (!response.ok) {
      console.error("Gemini Live token provisioning failed", { status: response.status });
      return res.status(503).json({ error: "Gemini Live is temporarily unavailable.", code: "GEMINI_LIVE_UNAVAILABLE" });
    }
    const token = await response.json() as { name?: string; expireTime?: string };
    if (!token.name) {
      return res.status(502).json({ error: "Gemini did not return a temporary session token.", code: "GEMINI_LIVE_TOKEN_INVALID" });
    }
    return res.json({
      token: token.name,
      model: config.GEMINI_LIVE_MODEL,
      expiresAt: token.expireTime ?? expireTime,
      singleUse: true,
      responseModality: "AUDIO"
    });
  } catch (error) {
    console.error("Gemini Live token request failed", { reason: error instanceof Error ? error.name : "unknown" });
    return res.status(504).json({ error: "Gemini Live token request timed out.", code: "GEMINI_LIVE_TIMEOUT" });
  }
});

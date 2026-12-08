import { Router } from "express";
import { z } from "zod";
import { config } from "./config.js";
import { readAccessToken } from "./security.js";

export const aiRouter = Router();

const inputSchema = z.object({
  message: z.string().trim().min(1).max(8000),
  language: z.string().max(16).default("ta"),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(4000) })).max(12).default([])
});

aiRouter.post("/chat", async (req, res) => {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Sign in to use XASI AI." });
  try { await readAccessToken(auth.slice(7).trim()); }
  catch { return res.status(401).json({ error: "Session expired. Sign in again." }); }

  const parsed = inputSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid chat request." });
  if (!config.AI_BASE_URL || !config.AI_API_KEY || !config.AI_MODEL) {
    return res.status(503).json({ error: "XASI online AI provider is not configured yet." });
  }

  try {
    const messages = [
      { role: "system", content: "You are XASI, a helpful personal AI assistant. Reply in " + (parsed.data.language === "ta" ? "Tamil" : parsed.data.language) + " unless the user asks otherwise." },
      ...parsed.data.history.map(item => ({ role: item.role, content: item.text })),
      { role: "user", content: parsed.data.message }
    ];
    const baseUrl = config.AI_BASE_URL.replace(/\/+$/, "");
    const response = await fetch(baseUrl + "/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + config.AI_API_KEY },
      body: JSON.stringify({ model: config.AI_MODEL, messages, temperature: 0.7 }),
      signal: AbortSignal.timeout(60000)
    });
    if (!response.ok) {
      console.error("AI provider returned status", response.status);
      return res.status(502).json({ error: "XASI AI provider request failed." });
    }
    const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    const reply = data.choices?.[0]?.message?.content?.trim();
    if (!reply) return res.status(502).json({ error: "XASI AI provider returned an empty response." });
    return res.json({ text: reply, language: parsed.data.language });
  } catch (error) {
    console.error("XASI AI request failed", error instanceof Error ? error.message : "unknown error");
    return res.status(504).json({ error: "XASI AI provider timed out or is unavailable." });
  }
});

const transcriptionSchema = z.object({
  audioBase64: z.string().min(16).max(24_000_000),
  mimeType: z.string().max(100).default("audio/mp4"),
  language: z.string().max(16).default("ta")
});

aiRouter.post("/transcribe", async (req, res) => {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Sign in to use XASI voice services." });
  try { await readAccessToken(auth.slice(7).trim()); }
  catch { return res.status(401).json({ error: "Session expired. Sign in again." }); }

  const parsed = transcriptionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid audio request." });
  if (!config.AI_BASE_URL || !config.AI_API_KEY) {
    return res.status(503).json({ error: "XASI speech provider is not configured yet." });
  }

  try {
    const bytes = Buffer.from(parsed.data.audioBase64, "base64");
    const form = new FormData();
    form.append("model", config.AI_STT_MODEL);
    form.append("language", parsed.data.language);
    form.append("file", new Blob([bytes], { type: parsed.data.mimeType }), "xasi-recording");
    const response = await fetch(config.AI_BASE_URL.replace(/\/+$/, "") + "/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: "Bearer " + config.AI_API_KEY },
      body: form,
      signal: AbortSignal.timeout(60000)
    });
    if (!response.ok) {
      console.error("XASI speech provider returned status", response.status);
      return res.status(502).json({ error: "XASI speech provider request failed." });
    }
    const result = await response.json() as { text?: string };
    if (!result.text?.trim()) return res.status(502).json({ error: "XASI speech provider returned no transcript." });
    return res.json({ text: result.text.trim(), language: parsed.data.language });
  } catch (error) {
    console.error("XASI transcription failed", error instanceof Error ? error.message : "unknown error");
    return res.status(504).json({ error: "XASI speech provider timed out or is unavailable." });
  }
});

import { Router } from "express";
import { z } from "zod";
import { config } from "./config.js";
import { readAccessToken } from "./security.js";

export const aiRouter = Router();

const XASI_SYSTEM_PROMPT = `You are XASI, a warm, lively and capable personal assistant.
Language policy:
- Understand Tamil script, Tanglish (Tamil written in Latin letters), English, and code-switching between them.
- Reply in natural spoken Tamil mixed with English technical terms when the user uses Tamil/Tanglish. Match the user's language mix.
- Sound friendly, energetic, confident and respectful; never robotic, overly formal, or artificially excited.
- Keep the answer concise unless detail is requested.
Reasoning and actions:
- Think through multi-step requests carefully and state practical next steps.
- Never claim you performed an action unless an authorized tool actually performed it and its result was verified.
- Do not invent access to the user's phone, apps, files, GitHub, Railway, or accounts. If no tool is available for an action, explain the limitation.
- Ask for confirmation before external side effects such as sending, publishing, deleting, purchases, or production changes.
- Do not reveal hidden chain-of-thought. Give concise conclusions and useful reasoning summaries.
Voice output:
- Write sentences that sound natural when spoken aloud. Avoid markdown tables, excessive symbols, and long URL strings in spoken responses.
- Use Tamil pronunciation-friendly wording. Keep product names, API names and code identifiers in their normal English form.`;

const inputSchema = z.object({
  message: z.string().trim().min(1).max(8000),
  language: z.string().max(16).default("ta"),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(4000) })).max(12).default([])
});

async function requireSession(req: import("express").Request, res: import("express").Response): Promise<boolean> {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Sign in to use XASI AI." });
    return false;
  }
  try {
    await readAccessToken(auth.slice(7).trim());
    return true;
  } catch {
    res.status(401).json({ error: "Session expired. Sign in again." });
    return false;
  }
}

aiRouter.post("/chat", async (req, res) => {
  if (!(await requireSession(req, res))) return;
  const parsed = inputSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid chat request." });
  if (!config.AI_BASE_URL || !config.AI_API_KEY || !config.AI_MODEL) {
    return res.status(503).json({ error: "XASI online AI provider is not configured yet." });
  }

  try {
    const messages = [
      { role: "system" as const, content: XASI_SYSTEM_PROMPT + "\nRequested response language: " + parsed.data.language },
      ...parsed.data.history.map(item => ({ role: item.role, content: item.text })),
      { role: "user" as const, content: parsed.data.message }
    ];
    const response = await fetch(config.AI_BASE_URL.replace(/\/+$/, "") + "/chat/completions", {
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

const voiceSchema = z.object({
  text: z.string().trim().min(1).max(4000),
  language: z.enum(["ta", "en"]).default("ta"),
  voice: z.enum(["charvi", "ahana", "vaidehi", "malini", "jahnavi"]).default("ahana")
});

aiRouter.get("/speak", async (req, res) => {
  if (!(await requireSession(req, res))) return;
  const parsed = voiceSchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: "Invalid voice request." });
  if (!config.TTS_BASE_URL || !config.TTS_API_KEY) {
    return res.status(503).json({ error: "XASI Mithi voice service is not configured." });
  }
  try {
    const query = new URLSearchParams({
      text: parsed.data.text,
      language: parsed.data.language,
      voice: parsed.data.voice
    });
    const response = await fetch(config.TTS_BASE_URL.replace(/\/+$/, "") + "/synthesize?" + query.toString(), {
      method: "GET",
      headers: { Authorization: "Bearer " + config.TTS_API_KEY },
      signal: AbortSignal.timeout(90000)
    });
    if (!response.ok) {
      console.error("XASI TTS service returned status", response.status);
      return res.status(502).json({ error: "XASI voice generation failed." });
    }
    const audio = Buffer.from(await response.arrayBuffer());
    if (!audio.length || audio.length > 12_000_000) {
      return res.status(502).json({ error: "XASI voice service returned invalid audio." });
    }
    res.setHeader("Content-Type", "audio/wav");
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).send(audio);
  } catch (error) {
    console.error("XASI TTS request failed", error instanceof Error ? error.message : "unknown error");
    return res.status(504).json({ error: "XASI voice service timed out or is unavailable." });
  }
});

aiRouter.post("/speak", async (req, res) => {
  if (!(await requireSession(req, res))) return;
  const parsed = voiceSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid voice request." });
  if (!config.TTS_BASE_URL || !config.TTS_API_KEY) {
    return res.status(503).json({ error: "XASI Mithi voice service is not configured." });
  }
  try {
    const response = await fetch(config.TTS_BASE_URL.replace(/\/+$/, "") + "/synthesize", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + config.TTS_API_KEY },
      body: JSON.stringify(parsed.data),
      signal: AbortSignal.timeout(90000)
    });
    if (!response.ok) {
      console.error("XASI TTS service returned status", response.status);
      return res.status(502).json({ error: "XASI voice generation failed." });
    }
    const audio = Buffer.from(await response.arrayBuffer());
    if (!audio.length || audio.length > 12_000_000) {
      return res.status(502).json({ error: "XASI voice service returned invalid audio." });
    }
    res.setHeader("Content-Type", "audio/wav");
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).send(audio);
  } catch (error) {
    console.error("XASI TTS request failed", error instanceof Error ? error.message : "unknown error");
    return res.status(504).json({ error: "XASI voice service timed out or is unavailable." });
  }
});

const transcriptionSchema = z.object({
  audioBase64: z.string().min(16).max(24_000_000),
  mimeType: z.string().max(100).default("audio/mp4"),
  language: z.string().max(16).default("ta")
});

aiRouter.post("/transcribe", async (req, res) => {
  if (!(await requireSession(req, res))) return;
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

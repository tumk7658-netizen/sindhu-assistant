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

const geminiApiKey = () => config.GEMINI_API_KEY || config.AI_API_KEY;
const geminiEndpoint = (model: string) =>
  "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent";

async function callGemini(model: string, contents: unknown[], signal: AbortSignal, systemInstruction?: string) {
  const key = geminiApiKey();
  if (!key) throw new Error("Gemini API key is not configured");
  return fetch(geminiEndpoint(model), {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({ contents, ...(systemInstruction ? { systemInstruction: { parts: [{ text: systemInstruction }] } } : {}) }),
    signal
  });
}

aiRouter.post("/chat", async (req, res) => {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Sign in to use XASI AI." });
  try { await readAccessToken(auth.slice(7).trim()); }
  catch { return res.status(401).json({ error: "Session expired. Sign in again." }); }

  const parsed = inputSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid chat request." });
  if (!geminiApiKey() || !config.AI_MODEL) {
    return res.status(503).json({ error: "XASI Gemini AI provider is not configured yet." });
  }

  try {
    const history = parsed.data.history.map(item => ({
      role: item.role === "assistant" ? "model" : "user",
      parts: [{ text: item.text }]
    }));
    const contents = [...history, { role: "user", parts: [{ text: parsed.data.message }] }]
      .reduce<Array<{ role: string; parts: Array<{ text: string }> }>>((merged, item) => {
        const previous = merged[merged.length - 1];
        if (previous?.role === item.role) previous.parts.push(...item.parts);
        else merged.push({ role: item.role, parts: [...item.parts] });
        return merged;
      }, []);
    const systemInstruction = "You are XASI, a helpful personal AI assistant. Reply in " +
      (parsed.data.language === "ta" ? "Tamil" : parsed.data.language) +
      " unless the user asks otherwise.";
    const response = await callGemini(config.AI_MODEL, contents, AbortSignal.timeout(60000), systemInstruction);
    if (!response.ok) {
      console.error("Gemini chat returned status", response.status);
      return res.status(502).json({ error: "XASI Gemini chat request failed." });
    }
    const data = await response.json() as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
    };
    const reply = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "").join("").trim();
    if (!reply) return res.status(502).json({ error: "XASI Gemini returned an empty response." });
    return res.json({ text: reply, language: parsed.data.language });
  } catch (error) {
    console.error("XASI Gemini chat failed", error instanceof Error ? error.message : "unknown error");
    return res.status(504).json({ error: "XASI Gemini chat timed out or is unavailable." });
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
  if (!geminiApiKey()) {
    return res.status(503).json({ error: "XASI Gemini speech provider is not configured yet." });
  }

  try {
    const mimeType = parsed.data.mimeType.split(";")[0].trim();
    const prompt = "Transcribe the attached audio accurately. The spoken language is " +
      (parsed.data.language === "ta" ? "Tamil" : parsed.data.language) +
      ". Return only the transcription text in the original spoken language. Do not translate or summarize.";
    const response = await callGemini(
      config.AI_STT_MODEL || config.AI_MODEL || "gemini-3.8-flash",
      [{ role: "user", parts: [
        { text: prompt },
        { inlineData: { mimeType, data: parsed.data.audioBase64 } }
      ] }],
      AbortSignal.timeout(60000)
    );
    if (!response.ok) {
      console.error("Gemini transcription returned status", response.status);
      return res.status(502).json({ error: "XASI Gemini transcription request failed." });
    }
    const data = await response.json() as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
    };
    const transcript = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "").join("").trim();
    if (!transcript) return res.status(502).json({ error: "XASI Gemini returned no transcription." });
    return res.json({ text: transcript, language: parsed.data.language });
  } catch (error) {
    console.error("XASI Gemini transcription failed", error instanceof Error ? error.message : "unknown error");
    return res.status(504).json({ error: "XASI Gemini transcription timed out or is unavailable." });
  }
});

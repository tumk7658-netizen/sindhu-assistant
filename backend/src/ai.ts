import { Router } from "express";
import { z } from "zod";
import { config, getAIProviderConfig } from "./config.js";
import { readAccessToken } from "./security.js";

export const aiRouter = Router();

const inputSchema = z.object({
  message: z.string().trim().min(1).max(4000),
  language: z.string().max(16).default("ta"),
  history: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    text: z.string().max(1200)
  })).max(8).default([])
});

async function authenticate(req: Parameters<Parameters<typeof aiRouter.get>[1]>[0], res: Parameters<Parameters<typeof aiRouter.get>[1]>[1]) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Sign in to use XASI AI.", code: "AUTH_REQUIRED" });
    return null;
  }
  try {
    return await readAccessToken(auth.slice(7).trim());
  } catch {
    res.status(401).json({ error: "Session expired. Sign in again.", code: "SESSION_EXPIRED" });
    return null;
  }
}

function providerReady(provider: ReturnType<typeof getAIProviderConfig>) {
  return Boolean(provider.baseUrl && provider.apiKey && provider.model);
}

function quotaError(res: Parameters<Parameters<typeof aiRouter.post>[1]>[1], response: Response) {
  const retryAfter = response.headers.get("retry-after");
  if (retryAfter) res.setHeader("Retry-After", retryAfter);
  return res.status(429).json({
    error: "இன்றைய இலவச AI பயன்பாட்டு வரம்பு அல்லது வேக வரம்பு எட்டப்பட்டுள்ளது. கட்டண AI-க்கு தானாக மாறமாட்டேன்.",
    code: "AI_QUOTA_EXHAUSTED",
    retryAfterSeconds: retryAfter ? Number(retryAfter) || null : null,
    offlineFallback: "LOCAL_COMMANDS_ONLY"
  });
}

aiRouter.get("/status", async (req, res) => {
  const session = await authenticate(req, res);
  if (!session) return;
  const provider = getAIProviderConfig();
  return res.json({
    provider: provider.name,
    model: provider.model || null,
    onlineConfigured: providerReady(provider),
    paidFallbackEnabled: false,
    offlineCapabilities: ["existing_device_voice_and_app_commands"],
    offlineGeneralLLMAvailable: false,
    quotaPolicy: { maxRequestsPerMinute: 25, maxRequestsPerDay: 950, automaticPaidFallback: false }
  });
});

aiRouter.post("/chat", async (req, res) => {
  const session = await authenticate(req, res);
  if (!session) return;

  const parsed = inputSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid chat request.", code: "INVALID_REQUEST" });

  const provider = getAIProviderConfig();
  if (!providerReady(provider)) {
    return res.status(503).json({
      error: provider.name === "groq"
        ? "Groq இலவச AI key இன்னும் Backend-ல் அமைக்கப்படவில்லை."
        : "Custom AI provider is not fully configured.",
      code: "AI_NOT_CONFIGURED",
      provider: provider.name,
      paidFallbackEnabled: false
    });
  }

  try {
    // Keep prompts compact so the free daily token allowance lasts longer.
    const history = parsed.data.history.slice(-4).map(item => ({
      role: item.role,
      content: item.text.slice(-600)
    }));
    const messages = [
      {
        role: "system",
        content: "You are XASI, a practical personal assistant. Reply naturally in " +
          (parsed.data.language === "ta" ? "spoken Tamil with familiar English technical words when useful" : parsed.data.language) +
          ". Be concise by default. Do not claim actions were completed unless verified. Never invent current facts. Keep the final answer focused."
      },
      ...history,
      { role: "user", content: parsed.data.message.slice(0, 2500) }
    ];

    const response = await fetch(provider.baseUrl + "/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + provider.apiKey
      },
      body: JSON.stringify({
        model: provider.model,
        messages,
        temperature: 0.5,
        max_tokens: 300
      }),
      signal: AbortSignal.timeout(45000)
    });

    if (response.status === 429) return quotaError(res, response);
    if (response.status === 401 || response.status === 403) {
      console.error("XASI AI provider authentication rejected", { provider: provider.name, status: response.status });
      return res.status(503).json({ error: "Groq API key செல்லுபடியாகவில்லை அல்லது அனுமதி இல்லை.", code: "AI_PROVIDER_AUTH_FAILED" });
    }
    if (!response.ok) {
      console.error("XASI AI provider returned status", { provider: provider.name, status: response.status });
      return res.status(response.status >= 500 ? 503 : 502).json({
        error: "XASI AI provider is temporarily unavailable.",
        code: "AI_PROVIDER_UNAVAILABLE",
        paidFallbackEnabled: false
      });
    }

    const data = await response.json() as {
      choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    };
    const raw = data.choices?.[0]?.message?.content;
    const reply = typeof raw === "string"
      ? raw.trim()
      : Array.isArray(raw)
        ? raw.map(part => part.text ?? "").join("").trim()
        : "";
    if (!reply) return res.status(502).json({ error: "XASI AI provider returned an empty response.", code: "AI_EMPTY_RESPONSE" });

    return res.json({
      text: reply,
      language: parsed.data.language,
      provider: provider.name,
      usage: data.usage ?? null
    });
  } catch (error) {
    console.error("XASI AI request failed", {
      provider: provider.name,
      reason: error instanceof Error ? error.name : "unknown"
    });
    return res.status(504).json({
      error: "XASI AI provider timed out or is unavailable.",
      code: "AI_TIMEOUT",
      paidFallbackEnabled: false
    });
  }
});

const transcriptionSchema = z.object({
  audioBase64: z.string().min(16).max(24_000_000),
  mimeType: z.string().max(100).default("audio/mp4"),
  language: z.string().max(16).default("ta")
});

aiRouter.post("/transcribe", async (req, res) => {
  const session = await authenticate(req, res);
  if (!session) return;

  const parsed = transcriptionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid audio request.", code: "INVALID_AUDIO_REQUEST" });
  const provider = getAIProviderConfig();
  if (!provider.baseUrl || !provider.apiKey || !provider.sttModel) {
    return res.status(503).json({ error: "XASI online speech fallback is not configured.", code: "STT_NOT_CONFIGURED" });
  }

  try {
    const bytes = Buffer.from(parsed.data.audioBase64, "base64");
    const form = new FormData();
    form.append("model", provider.sttModel);
    form.append("language", parsed.data.language);
    form.append("file", new Blob([bytes], { type: parsed.data.mimeType }), "xasi-recording");
    const response = await fetch(provider.baseUrl + "/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: "Bearer " + provider.apiKey },
      body: form,
      signal: AbortSignal.timeout(60000)
    });
    if (response.status === 429) return quotaError(res, response);
    if (!response.ok) {
      console.error("XASI speech provider returned status", { provider: provider.name, status: response.status });
      return res.status(response.status >= 500 ? 503 : 502).json({ error: "XASI speech provider request failed.", code: "STT_PROVIDER_FAILED" });
    }
    const result = await response.json() as { text?: string };
    if (!result.text?.trim()) return res.status(502).json({ error: "XASI speech provider returned no transcript.", code: "STT_EMPTY_RESPONSE" });
    return res.json({ text: result.text.trim(), language: parsed.data.language, provider: provider.name });
  } catch (error) {
    console.error("XASI transcription failed", { provider: provider.name, reason: error instanceof Error ? error.name : "unknown" });
    return res.status(504).json({ error: "XASI speech provider timed out or is unavailable.", code: "STT_TIMEOUT" });
  }
});

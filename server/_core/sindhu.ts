import type { Express, NextFunction, Request, Response } from "express";
import { ENV } from "./env";
import { sdk } from "./sdk";
import { chatSchema, transcriptionSchema } from "./sindhu-schemas";
import { generateImage } from "./imageGeneration";

type RateBucket = { startedAt: number; count: number };
const rateBuckets = new Map<string, RateBucket>();
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 20;
const MAX_AUDIO_BYTES = 8 * 1024 * 1024;

function takeRateLimit(req: Request, res: Response, next: NextFunction) {
  const key = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const current = rateBuckets.get(key);
  if (!current || now - current.startedAt >= RATE_WINDOW_MS) {
    rateBuckets.set(key, { startedAt: now, count: 1 });
  } else if (current.count >= RATE_LIMIT) {
    res.status(429).json({ error: "Too many requests. Please wait and try again." });
    return;
  } else {
    current.count += 1;
  }

  if (rateBuckets.size > 1_000) {
    for (const [bucketKey, bucket] of rateBuckets) {
      if (now - bucket.startedAt >= RATE_WINDOW_MS) rateBuckets.delete(bucketKey);
    }
  }
  next();
}

function apiEndpoint(baseUrl: string, path: string): string {
  const trimmed = baseUrl.replace(/\/+$/, "");
  return trimmed.endsWith("/v1") ? `${trimmed}/${path}` : `${trimmed}/v1/${path}`;
}

function languageName(language: "ta" | "en"): string {
  return language === "ta" ? "Tamil" : "English";
}

function getLlmConfig() {
  if (ENV.sindhuLlmBaseUrl || ENV.sindhuLlmApiKey) {
    if (!ENV.sindhuLlmBaseUrl || !ENV.sindhuLlmApiKey) return null;
    return {
      baseUrl: ENV.sindhuLlmBaseUrl,
      apiKey: ENV.sindhuLlmApiKey,
      model: ENV.sindhuLlmModel || undefined,
    };
  }
  if (!ENV.manusApiUrl || !ENV.manusApiKey) return null;
  return { baseUrl: ENV.manusApiUrl, apiKey: ENV.manusApiKey, model: undefined };
}

function getSttConfig() {
  if (ENV.sindhuSttBaseUrl || ENV.sindhuSttApiKey) {
    if (!ENV.sindhuSttBaseUrl || !ENV.sindhuSttApiKey) return null;
    return {
      baseUrl: ENV.sindhuSttBaseUrl,
      apiKey: ENV.sindhuSttApiKey,
      model: ENV.sindhuSttModel || "whisper-1",
    };
  }
  if (!ENV.manusApiUrl || !ENV.manusApiKey) return null;
  return { baseUrl: ENV.manusApiUrl, apiKey: ENV.manusApiKey, model: "whisper-1" };
}

async function requireSignedIn(req: Request, res: Response): Promise<boolean> {
  try {
    await sdk.authenticateRequest(req);
    return true;
  } catch {
    res.status(401).json({ error: "Sign in to Sindhu before using AI or voice transcription." });
    return false;
  }
}

export function registerSindhuRoutes(app: Express) {
  app.post("/api/sindhu/chat", takeRateLimit, async (req, res) => {
    if (!(await requireSignedIn(req, res))) return;

    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Please enter a question under 4,000 characters." });
      return;
    }

    const config = getLlmConfig();
    if (!config) {
      res.status(503).json({ error: "Sindhu's AI service is not configured yet." });
      return;
    }

    const { message, language, history } = parsed.data;
    const systemPrompt =
      language === "ta"
        ? "நீங்கள் Sindhu, தமிழ் மற்றும் English பேசும் உதவியாளர். பயனர் கேட்ட கேள்விக்கு எளிய, இயல்பான தமிழில் சுருக்கமாக பதிலளிக்கவும். பயனர் English கேட்டால் English-ல் பதிலளிக்கவும். சட்டம் அல்லது உடல்நலம் போன்ற துறைகளில் பொதுத் தகவல் மட்டுமே வழங்கி, நிபுணர் ஆலோசனைக்கு மாற்றாக அல்ல என்பதைத் தெளிவுபடுத்தவும். தொலைபேசி, செய்தி, இடம், அவசர நடவடிக்கை போன்ற செயல்களை நீங்கள் செய்யவோ செய்ததாகக் கூறவோ வேண்டாம்; app-இல் பயனர் உறுதிப்படுத்தும் controls மூலம் மட்டுமே அவை செய்யப்படும்."
        : "You are Sindhu, a concise Tamil-English voice assistant. Answer in conversational English unless the user asks for Tamil. For legal or health topics, provide general information and make clear that it is not a substitute for professional advice. Do not claim to perform calls, messaging, location sharing, or emergency actions; those require the app's explicit user-confirmation controls.";

    const messages = [
      { role: "system", content: systemPrompt },
      ...history.map((item) => ({ role: item.role, content: item.text })),
      { role: "user", content: message },
    ];

    try {
      const response = await fetch(apiEndpoint(config.baseUrl, "chat/completions"), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...(config.model ? { model: config.model } : {}),
          messages,
          temperature: 0.5,
        }),
        signal: AbortSignal.timeout(45_000),
      });
      const payload = (await response.json().catch(() => null)) as
        | { error?: { message?: string } | string; choices?: Array<{ message?: { content?: string } }> }
        | null;
      if (!response.ok || payload?.error) {
        res.status(response.status === 429 ? 429 : 502).json({
          error:
            language === "ta"
              ? "இப்போது பதில் பெற முடியவில்லை. மீண்டும் முயற்சிக்கவும்."
              : "Sindhu could not answer right now. Please try again.",
        });
        return;
      }
      const answer = payload?.choices?.[0]?.message?.content;
      if (typeof answer !== "string" || !answer.trim()) {
        res.status(502).json({
          error:
            language === "ta"
              ? "பதில் கிடைக்கவில்லை. கேள்வியை மீண்டும் முயற்சிக்கவும்."
              : "Sindhu returned no answer. Please try your question again.",
        });
        return;
      }
      res.json({ text: answer.trim(), language: languageName(language) });
    } catch {
      res.status(502).json({
        error:
          language === "ta"
            ? "AI சேவை தற்காலிகமாக கிடைக்கவில்லை. மீண்டும் முயற்சிக்கவும்."
            : "The AI service is temporarily unavailable. Please try again.",
      });
    }
  });

  app.post("/api/sindhu/transcribe", takeRateLimit, async (req, res) => {
    if (!(await requireSignedIn(req, res))) return;

    const parsed = transcriptionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Recording format is not supported or the recording is too large." });
      return;
    }

    const { audioBase64, mimeType, language } = parsed.data;
    const audioBytes = Buffer.from(audioBase64, "base64");
    if (!audioBytes.length || audioBytes.length > MAX_AUDIO_BYTES) {
      res.status(413).json({ error: "Record a shorter voice message and try again." });
      return;
    }

    const config = getSttConfig();
    if (!config) {
      res.status(503).json({ error: "Sindhu's speech service is not configured yet." });
      return;
    }

    const extensionByMime: Record<string, string> = {
      "audio/webm": "webm",
      "audio/mp4": "m4a",
      "audio/m4a": "m4a",
      "audio/mpeg": "mp3",
      "audio/mp3": "mp3",
      "audio/wav": "wav",
      "audio/ogg": "ogg",
    };
    const form = new FormData();
    form.append("file", new Blob([Uint8Array.from(audioBytes)], { type: mimeType }), `sindhu.${extensionByMime[mimeType]}`);
    form.append("model", config.model);
    form.append("response_format", "verbose_json");
    form.append("prompt", `Transcribe the user's speech accurately. The main language is ${languageName(language)}; the user may code-switch between Tamil and English.`);

    try {
      const response = await fetch(apiEndpoint(config.baseUrl, "audio/transcriptions"), {
        method: "POST",
        headers: { Authorization: `Bearer ${config.apiKey}` },
        body: form,
        signal: AbortSignal.timeout(60_000),
      });
      const payload = (await response.json().catch(() => null)) as { text?: unknown; error?: unknown } | null;
      if (!response.ok || payload?.error || typeof payload?.text !== "string") {
        res.status(response.status === 429 ? 429 : 502).json({
          error:
            language === "ta"
              ? "குரலை உரையாக்க முடியவில்லை. மீண்டும் பதிவு செய்யவும்."
              : "Sindhu could not transcribe that recording. Please try again.",
        });
        return;
      }
      res.json({ text: payload.text.trim(), language: languageName(language) });
    } catch {
      res.status(502).json({
        error:
          language === "ta"
            ? "குரல் சேவை தற்காலிகமாக கிடைக்கவில்லை. மீண்டும் முயற்சிக்கவும்."
            : "The speech service is temporarily unavailable. Please try again.",
      });
    }
  });
  app.post("/api/sindhu/vision", takeRateLimit, async (req, res) => {
    if (!(await requireSignedIn(req, res))) return;
    const imageBase64 = typeof req.body?.imageBase64 === "string" ? req.body.imageBase64 : "";
    const mimeType = req.body?.mimeType;
    const question = typeof req.body?.question === "string" ? req.body.question.trim() : "இந்தப் படத்தில் என்ன இருக்கிறது? தமிழில் விளக்கவும்.";
    if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType) ||
        imageBase64.length < 100 || imageBase64.length > 9_000_000 ||
        !question || question.length > 2000) {
      res.status(400).json({ error: "சரியான படம் மற்றும் கேள்வியை வழங்கவும்." });
      return;
    }
    const config = getLlmConfig();
    if (!config) {
      res.status(503).json({ error: "Vision AI சேவை அமைக்கப்படவில்லை." });
      return;
    }
    try {
      const response = await fetch(apiEndpoint(config.baseUrl, "chat/completions"), {
        method: "POST",
        headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(config.model ? { model: config.model } : {}),
          messages: [
            { role: "system", content: "You are Sindhu Vision Intelligence. Analyze the supplied image carefully. Answer in natural Tamil, distinguish visible facts from uncertainty, and never invent unreadable text." },
            { role: "user", content: [
              { type: "text", text: question },
              { type: "image_url", image_url: { url: `data:${mimeType};base64,${imageBase64}`, detail: "high" } }
            ] }
          ],
          temperature: 0.2,
        }),
        signal: AbortSignal.timeout(60_000),
      });
      const payload = await response.json().catch(() => null) as { choices?: Array<{ message?: { content?: string } }> } | null;
      const answer = payload?.choices?.[0]?.message?.content;
      if (!response.ok || typeof answer !== "string" || !answer.trim()) {
        res.status(502).json({ error: "படத்தைப் புரிந்துகொள்ள முடியவில்லை. மீண்டும் முயற்சிக்கவும்." });
        return;
      }
      res.json({ answer: answer.trim() });
    } catch {
      res.status(502).json({ error: "Vision AI இணைப்பில் பிழை. மீண்டும் முயற்சிக்கவும்." });
    }
  });

  app.post("/api/sindhu/creative/generate-image", takeRateLimit, async (req, res) => {
    if (!(await requireSignedIn(req, res))) return;
    const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
    if (!prompt || prompt.length > 4000) {
      res.status(400).json({ error: "பட உருவாக்கத்திற்கான prompt 1 முதல் 4000 எழுத்துகள் வரை இருக்க வேண்டும்." });
      return;
    }
    try {
      const result = await generateImage({ prompt });
      if (!result.url) {
        res.status(502).json({ error: "உருவாக்கப்பட்ட படம் சேமிக்கப்படவில்லை." });
        return;
      }
      res.json({ imageUrl: result.url });
    } catch (error) {
      res.status(502).json({ error: error instanceof Error ? error.message : "பட உருவாக்கம் தோல்வியடைந்தது." });
    }
  });

}

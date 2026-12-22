import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { pool } from "./db.js";
import { config } from "./config.js";
import { readAccessToken } from "./security.js";

export const mediaRouter = Router();

export const IMAGE_MIME = ["image/jpeg", "image/png", "image/webp"] as const;
export const AUDIO_MIME = [
  "audio/mpeg", "audio/mp3", "audio/mp4", "audio/m4a", "audio/x-m4a", "audio/aac",
  "audio/wav", "audio/x-wav", "audio/ogg", "audio/webm", "audio/flac",
] as const;
const MAX_IMAGE_B64 = 9_000_000;
const MAX_AUDIO_B64 = 24_000_000;

const visionSchema = z.object({
  kind: z.enum(["image", "audio"]),
  data: z.string().min(100),
  mimeType: z.string().max(100),
  question: z.string().trim().min(1).max(2000).default("இதை தமிழில் விளக்கவும்.")
});

/** Validates the media request. Video is explicitly unsupported. */
export function validateVisionInput(input: unknown):
  | { ok: true; value: z.infer<typeof visionSchema> }
  | { ok: false; error: string } {
  const parsed = visionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid request. Send image or audio only." };
  const v = parsed.data;
  const mime = v.mimeType.toLowerCase().split(";")[0]?.trim() ?? "";
  if (mime.startsWith("video/")) return { ok: false, error: "Video is not supported. Choose an image or an audio file." };
  if (v.kind === "image" && !(IMAGE_MIME as readonly string[]).includes(mime)) return { ok: false, error: "Unsupported image type. Use JPEG, PNG or WebP." };
  if (v.kind === "audio" && !(AUDIO_MIME as readonly string[]).includes(mime)) return { ok: false, error: "Unsupported audio type." };
  if (v.kind === "image" && v.data.length > MAX_IMAGE_B64) return { ok: false, error: "Image is too large." };
  if (v.kind === "audio" && v.data.length > MAX_AUDIO_B64) return { ok: false, error: "Audio is too large." };
  return { ok: true, value: { ...v, mimeType: mime } };
}

async function requireUser(req: Request, res: Response): Promise<{ userId: string; email: string } | null> {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) { res.status(401).json({ error: "Sign in to use XASI." }); return null; }
  try { return await readAccessToken(auth.slice(7).trim()); }
  catch { res.status(401).json({ error: "Session expired. Sign in again." }); return null; }
}

function base() { return (config.AI_BASE_URL ?? "").replace(/\/+$/, ""); }
function aiReady() { return Boolean(config.AI_BASE_URL && config.AI_API_KEY && config.AI_MODEL); }

async function chat(messages: unknown[]): Promise<string | null> {
  const response = await fetch(base() + "/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + config.AI_API_KEY },
    body: JSON.stringify({ model: config.AI_MODEL, messages, temperature: 0.2 }),
    signal: AbortSignal.timeout(60000)
  });
  if (!response.ok) { console.error("Vision provider status", response.status); return null; }
  const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
  return data.choices?.[0]?.message?.content?.trim() || null;
}

async function transcribe(b64: string, mime: string): Promise<string | null> {
  const form = new FormData();
  form.append("model", config.AI_STT_MODEL);
  form.append("file", new Blob([Buffer.from(b64, "base64")], { type: mime }), "xasi-audio");
  const response = await fetch(base() + "/audio/transcriptions", {
    method: "POST", headers: { Authorization: "Bearer " + config.AI_API_KEY }, body: form,
    signal: AbortSignal.timeout(60000)
  });
  if (!response.ok) { console.error("STT provider status", response.status); return null; }
  const data = await response.json() as { text?: string };
  return data.text?.trim() || null;
}

mediaRouter.post("/vision", async (req, res) => {
  if (!(await requireUser(req, res))) return;
  const input = validateVisionInput(req.body);
  if (!input.ok) return res.status(400).json({ error: input.error });
  if (!aiReady()) return res.status(503).json({ error: "XASI online AI provider is not configured yet." });
  const { kind, data, mimeType, question } = input.value;
  try {
    const system = { role: "system", content: "You are Sindhu Vision Intelligence. Answer in natural Tamil. Separate visible/audible facts from uncertainty and never invent unreadable text or unheard words." };
    if (kind === "image") {
      const answer = await chat([system, { role: "user", content: [
        { type: "text", text: question },
        { type: "image_url", image_url: { url: `data:${mimeType};base64,${data}` } }
      ] }]);
      if (!answer) return res.status(502).json({ error: "Could not analyse the image. Try again." });
      return res.json({ kind, answer });
    }
    const transcript = await transcribe(data, mimeType);
    if (!transcript) return res.status(502).json({ error: "Could not transcribe the audio. Try again." });
    const answer = await chat([system, { role: "user", content: `Audio transcript:\n"""${transcript}"""\n\n${question}` }]);
    if (!answer) return res.status(502).json({ error: "Could not analyse the audio. Try again." });
    return res.json({ kind, answer, transcript });
  } catch (error) {
    console.error("Vision request failed", error instanceof Error ? error.message : "unknown error");
    return res.status(504).json({ error: "AI provider timed out or is unavailable." });
  }
});

// ---- Creative Studio: generate, store (Postgres), list, retrieve, delete ----
const MAX_IMAGE_BYTES = 10_000_000;

mediaRouter.post("/creative/generate-image", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const parsed = z.object({ prompt: z.string().trim().min(1).max(4000) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Prompt must be 1 to 4000 characters." });
  if (!config.AI_BASE_URL || !config.AI_API_KEY || !config.AI_IMAGE_MODEL) {
    return res.status(503).json({ error: "Image generation is not configured (AI_IMAGE_MODEL missing)." });
  }
  try {
    const response = await fetch(base() + "/images/generations", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + config.AI_API_KEY },
      body: JSON.stringify({ model: config.AI_IMAGE_MODEL, prompt: parsed.data.prompt, n: 1, response_format: "b64_json" }),
      signal: AbortSignal.timeout(120000)
    });
    if (!response.ok) { console.error("Image provider status", response.status); return res.status(502).json({ error: "Image provider request failed." }); }
    const payload = await response.json() as { data?: Array<{ b64_json?: string; url?: string }> };
    const item = payload.data?.[0];
    let bytes: Buffer | null = null;
    let mime = "image/png";
    if (item?.b64_json) bytes = Buffer.from(item.b64_json, "base64");
    else if (item?.url && /^https:\/\//.test(item.url)) {
      const img = await fetch(item.url, { signal: AbortSignal.timeout(60000) });
      const type = (img.headers.get("content-type") ?? "").split(";")[0] ?? "";
      if (img.ok && (IMAGE_MIME as readonly string[]).includes(type)) { bytes = Buffer.from(await img.arrayBuffer()); mime = type; }
    }
    if (!bytes || !bytes.length || bytes.length > MAX_IMAGE_BYTES) return res.status(502).json({ error: "Image provider returned no usable image." });
    if (bytes[0] === 0xff && bytes[1] === 0xd8) mime = "image/jpeg";
    const saved = await pool.query(
      "INSERT INTO creative_images (user_id, prompt, mime_type, data) VALUES ($1, $2, $3, $4) RETURNING id, created_at",
      [user.userId, parsed.data.prompt, mime, bytes]
    );
    return res.json({ id: saved.rows[0].id, imageUrl: `/api/sindhu/creative/images/${saved.rows[0].id}`, createdAt: saved.rows[0].created_at });
  } catch (error) {
    console.error("Image generation failed", error instanceof Error ? error.message : "unknown error");
    return res.status(504).json({ error: "Image provider timed out or is unavailable." });
  }
});

const uuid = z.string().uuid();
const idOf = (req: Request): string | null => { const r = uuid.safeParse(req.params.id); return r.success ? r.data : null; };

mediaRouter.get("/creative/images", async (req, res, next) => {
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const r = await pool.query(
      "SELECT id, prompt, mime_type, created_at FROM creative_images WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50", [user.userId]);
    return res.json({ images: r.rows.map(row => ({ id: row.id, prompt: row.prompt, mimeType: row.mime_type, createdAt: row.created_at, imageUrl: `/api/sindhu/creative/images/${row.id}` })) });
  } catch (e) { next(e); }
});

mediaRouter.get("/creative/images/:id", async (req, res, next) => {
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const id = idOf(req);
    if (!id) return res.status(404).json({ error: "Not found" });
    const r = await pool.query("SELECT mime_type, data FROM creative_images WHERE id = $1 AND user_id = $2", [id, user.userId]);
    if (!r.rowCount) return res.status(404).json({ error: "Not found" });
    res.setHeader("Content-Type", r.rows[0].mime_type);
    res.setHeader("Cache-Control", "private, max-age=3600");
    return res.send(r.rows[0].data);
  } catch (e) { next(e); }
});

mediaRouter.delete("/creative/images/:id", async (req, res, next) => {
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const id = idOf(req);
    if (!id) return res.status(404).json({ error: "Not found" });
    const r = await pool.query("DELETE FROM creative_images WHERE id = $1 AND user_id = $2", [id, user.userId]);
    return r.rowCount ? res.json({ deleted: true }) : res.status(404).json({ error: "Not found" });
  } catch (e) { next(e); }
});

// ---- Access control: owner vs family member ----
mediaRouter.get("/access", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const owner = Boolean(config.OWNER_EMAIL) && user.email.toLowerCase() === config.OWNER_EMAIL.trim().toLowerCase();
  return res.json({
    role: owner ? "owner" : "family",
    ownerConfigured: Boolean(config.OWNER_EMAIL),
    capabilities: owner
      ? ["voice", "vision", "creative", "tasks", "family-manage", "security-settings"]
      : ["voice", "vision", "creative", "tasks"]
  });
});

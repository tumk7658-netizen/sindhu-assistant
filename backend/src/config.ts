import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  CORS_ORIGINS: z.string().default(""),
  OAUTH_CLIENT_ID: z.string().min(1).default("xasi-android"),
  OAUTH_REDIRECT_URIS: z.string().default("xasi://oauth/callback"),
  AI_PROVIDER: z.enum(["groq", "custom"]).default("groq"),
  GROQ_BASE_URL: z.string().url().default("https://api.groq.com/openai/v1"),
  GROQ_API_KEY: z.string().optional().default(""),
  GROQ_MODEL: z.string().min(1).default("openai/gpt-oss-120b"),
  GROQ_STT_MODEL: z.string().min(1).default("whisper-large-v3-turbo"),
  // Gemini Live key is server-only; the app receives short-lived, one-use ephemeral tokens.
  GEMINI_API_KEY: z.string().optional().default(""),
  GEMINI_LIVE_MODEL: z.string().min(1).default("gemini-3.8-live"),
  // Custom OpenAI-compatible provider is disabled unless AI_PROVIDER=custom is explicit.
  AI_BASE_URL: z.string().url().optional().or(z.literal("")),
  AI_API_KEY: z.string().optional().default(""),
  AI_MODEL: z.string().optional().default(""),
  AI_STT_MODEL: z.string().optional().default("whisper-1")
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  throw new Error("Invalid backend environment: " + parsed.error.issues.map(i => i.path.join(".")).join(", "));
}

export const config = {
  ...parsed.data,
  corsOrigins: parsed.data.CORS_ORIGINS.split(",").map(v => v.trim()).filter(Boolean),
  oauthRedirectUris: parsed.data.OAUTH_REDIRECT_URIS.split(",").map(v => v.trim()).filter(Boolean)
};

export function getAIProviderConfig() {
  if (config.AI_PROVIDER === "custom") {
    return {
      name: "custom" as const,
      baseUrl: config.AI_BASE_URL?.replace(/\/+$/, "") ?? "",
      apiKey: config.AI_API_KEY,
      model: config.AI_MODEL,
      sttModel: config.AI_STT_MODEL
    };
  }
  return {
    name: "groq" as const,
    baseUrl: config.GROQ_BASE_URL.replace(/\/+$/, ""),
    apiKey: config.GROQ_API_KEY,
    model: config.GROQ_MODEL,
    sttModel: config.GROQ_STT_MODEL
  };
}

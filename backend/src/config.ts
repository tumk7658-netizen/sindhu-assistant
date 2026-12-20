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
  AI_BASE_URL: z.string().url().optional().or(z.literal("")),
  AI_API_KEY: z.string().optional().default(""),
  AI_MODEL: z.string().optional().default(""),
  AI_STT_MODEL: z.string().optional().default("whisper-1"),
  // Optional: image-generation model (OpenAI-compatible /images/generations). Creative Studio is disabled without it.
  AI_IMAGE_MODEL: z.string().optional().default(""),
  // Optional: email of the owner account. Without it nobody is treated as owner (fail closed).
  OWNER_EMAIL: z.string().optional().default("")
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

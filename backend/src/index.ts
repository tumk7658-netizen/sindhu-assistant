import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { resolve } from "node:path";
import { config, getAIProviderConfig } from "./config.js";
import { pool } from "./db.js";
import { authRouter } from "./auth.js";
import { portalRouter } from "./portal.js";
import { oauthRouter } from "./oauth.js";
import { aiRouter } from "./ai.js";
import { liveRouter } from "./live.js";

const app = express();
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || config.corsOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed"));
  },
  methods: ["GET", "POST"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));
app.use(express.json({ limit: "32mb" }));
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: "draft-7", legacyHeaders: false }));
// General app APIs retain a reasonable guard; AI endpoints have additional provider-aligned limits.
app.use("/api/sindhu", rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: "draft-7", legacyHeaders: false }));
app.use("/api/sindhu/live-token", rateLimit({ windowMs: 60 * 1000, limit: 10, standardHeaders: "draft-7", legacyHeaders: false }));
app.use("/api/sindhu/chat", rateLimit({
  windowMs: 60 * 1000,
  limit: 25,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ error: "ஒரு நிமிட இலவச AI request வரம்பு எட்டப்பட்டுள்ளது.", code: "APP_AI_RPM_LIMIT", paidFallbackEnabled: false })
}));
app.use("/api/sindhu/chat", rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: 950,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ error: "இன்றைய இலவச AI request வரம்பு எட்டப்பட்டுள்ளது. நாளை மீண்டும் முயற்சி செய்யலாம்.", code: "APP_AI_DAILY_LIMIT", paidFallbackEnabled: false })
}));
app.use("/portal", rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: "draft-7", legacyHeaders: false }));
app.get("/login", (_req, res) => res.sendFile(resolve("portal/index.html")));
app.get("/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    const ai = getAIProviderConfig();
    res.json({
      status: "ok",
      service: "xasi-api",
      database: "connected",
      aiProvider: ai.name,
      aiConfigured: Boolean(ai.baseUrl && ai.apiKey && ai.model),
      paidFallbackEnabled: false
    });
  } catch (error) {
    console.error("Healthcheck database query failed", error instanceof Error ? error.message : "unknown error");
    res.status(503).json({ status: "degraded", service: "xasi-api", database: "unavailable" });
  }
});
app.use("/api/auth", authRouter);
app.use("/api/sindhu", liveRouter);
app.use("/api/sindhu", aiRouter);
app.use("/portal", portalRouter);
app.use("/oauth", oauthRouter);
app.use((_req, res) => res.status(404).json({ error: "Not found" }));
app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Request failed", error instanceof Error ? error.message : "unknown error");
  if (!res.headersSent) res.status(500).json({ error: "Internal server error" });
});

app.listen(config.PORT, "0.0.0.0", () => {
  console.log(`XASI API listening on port ${config.PORT}`);
});

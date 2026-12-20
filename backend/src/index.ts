import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { resolve } from "node:path";
import { config } from "./config.js";
import { pool } from "./db.js";
import { authRouter } from "./auth.js";
import { portalRouter } from "./portal.js";
import { oauthRouter } from "./oauth.js";
import { mediaRouter } from "./media.js";
import { aiRouter } from "./ai.js";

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
// Media endpoints carry base64 images/audio; everything else keeps the small default limit.
const mediaJson = express.json({ limit: "26mb" });
app.use(["/api/sindhu/vision", "/api/sindhu/transcribe"], mediaJson);
app.use(express.json({ limit: "32kb" }));
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: "draft-7", legacyHeaders: false }));
app.use("/api/sindhu", rateLimit({ windowMs: 60 * 1000, limit: 20, standardHeaders: "draft-7", legacyHeaders: false }));
app.use("/portal", rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: "draft-7", legacyHeaders: false }));
app.get("/login", (_req, res) => res.sendFile(resolve("portal/index.html")));
app.get("/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({
      status: "ok",
      service: "xasi-api",
      database: "connected",
      aiConfigured: Boolean(config.AI_BASE_URL && config.AI_API_KEY && config.AI_MODEL)
    });
  } catch (error) {
    console.error("Healthcheck database query failed", error instanceof Error ? error.message : "unknown error");
    res.status(503).json({ status: "degraded", service: "xasi-api", database: "unavailable" });
  }
});
app.use("/api/auth", authRouter);
app.use("/api/sindhu", aiRouter);
app.use("/api/sindhu", mediaRouter);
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

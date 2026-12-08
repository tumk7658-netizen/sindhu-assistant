import pg from "pg";
import { config } from "./config.js";

export const pool = new pg.Pool({
  connectionString: config.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
  // Railway's managed Postgres SSL proxy uses a platform certificate
  // that is not present in the Node.js public CA bundle.
  ssl: config.NODE_ENV === "production" ? { rejectUnauthorized: false } : undefined
});

pool.on("error", error => {
  console.error("Unexpected PostgreSQL pool error", error.message);
});

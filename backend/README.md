# XASI first-party backend

This service is the first-party API and identity foundation for XASI. It does not call Manus OAuth or depend on Expo.

## Routes

- `GET /health` — API and PostgreSQL readiness.
- `POST /api/auth/register` — create an account and issue a session.
- `POST /api/auth/login` — authenticate and issue a session.
- `POST /api/auth/refresh` — rotate a refresh token.
- `POST /api/auth/logout` — revoke a refresh token.

The identity layer uses scrypt password hashes, short-lived HS256 access tokens, opaque rotating refresh tokens stored only as SHA-256 hashes, and rate limiting. All secrets are supplied through the deployment environment; no production credentials belong in Git.

## Local/deployment requirements

- Node.js 22+
- PostgreSQL 14+
- Set every required variable from `.env.example`.
- Apply `migrations/001_initial.sql` once before starting the service.
- Build with `npm ci && npm run build`; run with `npm start`.

The API URL is intentionally not fabricated here. It becomes a real public URL only after this service and its PostgreSQL database are deployed. The mobile app must consume that deployed URL via runtime configuration.

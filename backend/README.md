# XASI first-party API and identity service

Own XASI API, account identity, hosted sign-in portal, and OAuth 2.0 authorization-code flow with PKCE (S256). This service has no Manus OAuth or Expo runtime dependency.

## Endpoints

- `GET /health` — API and PostgreSQL readiness plus non-secret AI provider readiness.
- `GET /api/sindhu/status` — authenticated AI provider and offline capability status; never returns credentials.
- `POST /api/sindhu/chat` — authenticated Groq-first chat completion.
- `POST /api/sindhu/transcribe` — authenticated online transcription fallback. Prefer on-device recognition whenever it is integrated and available.
- `POST /api/auth/register` — create an account.
- `POST /api/auth/login` — authenticate and issue access/refresh tokens.
- `POST /api/auth/refresh` — rotate a refresh token.
- `POST /api/auth/logout` — revoke a refresh token.
- `GET /login` — first-party XASI sign-in portal.
- `POST /portal/session` — create the secure portal session.
- `GET /oauth/authorize` — OAuth authorization-code endpoint (PKCE S256).
- `POST /oauth/token` — one-time authorization-code exchange.

Passwords are hashed with scrypt. Refresh tokens are random opaque values stored only as SHA-256 hashes and rotated on use. Authorization codes expire after five minutes, are single-use, and are bound to the exact redirect URI and PKCE challenge. Security headers and endpoint rate limits are enabled.

## Free-first AI configuration

The default provider is Groq; no paid provider is selected automatically.

- `AI_PROVIDER=groq`
- `GROQ_BASE_URL=https://api.groq.com/openai/v1`
- `GROQ_API_KEY` — store only as a Railway secret; never commit it or put it in the Android app.
- `GROQ_MODEL=openai/gpt-oss-120b`
- `GROQ_STT_MODEL=whisper-large-v3-turbo`

The chat endpoint caps responses at 300 output tokens and sends only the four most recent, shortened history messages to reduce token use. App-side safeguards are 25 chat requests/minute and 950/day per running backend instance. Groq applies its own organization-level RPM, RPD, TPM and TPD limits; the provider's current account Limits page is authoritative. A 429 is returned transparently and the app never silently switches to a paid provider.

To use another OpenAI-compatible provider, `AI_PROVIDER=custom` must be set explicitly and the custom variables populated. Do not do this for a paid provider without explicit approval.

## Offline capability boundary

The existing Android voice/command engine remains untouched. Existing local voice recognition and deterministic app/device commands can continue where supported. A general-purpose on-device LLM is **not yet integrated**; this backend reports that honestly rather than pretending that a scripted fallback is a local LLM. The on-device LLM must be selected and benchmarked on the target Android phone (RAM, thermal throttling, battery, model size, Tamil quality) before adding a runtime or downloading a large model. No paid cloud fallback is enabled.

## Database and run

Requires Node.js 22+ and PostgreSQL 14+.

```sh
npm install
npm run build
npm run migrate
npm start
```

Migrations are versioned and applied once using the `schema_migrations` table. Run migrations as a deployment/release step before starting new application versions.

## Secrets and deployment

Copy `.env.example` to the deployment environment. Never commit real credentials. The Android client ID is public and is not an app secret. The redirect URI must exactly match the Android deep-link intent filter before login is enabled in the app.

The backend source and container build are prepared. Public API/OAuth URLs are deliberately not stated until a real service and database have been provisioned and deployed. Do not place production secrets in GitHub source files or APK build logs.

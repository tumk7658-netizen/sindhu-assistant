# XASI first-party API and identity service

Own XASI API, account identity, hosted sign-in portal, and OAuth 2.0 authorization-code flow with PKCE (S256). This service has no Manus OAuth or Expo runtime dependency.

## Endpoints

- `GET /health` — API and PostgreSQL readiness.
- `POST /api/auth/register` — create an account.
- `POST /api/auth/login` — authenticate and issue access/refresh tokens.
- `POST /api/auth/refresh` — rotate a refresh token.
- `POST /api/auth/logout` — revoke a refresh token.
- `GET /login` — first-party XASI sign-in portal.
- `POST /portal/session` — create the secure portal session.
- `GET /oauth/authorize` — OAuth authorization-code endpoint (PKCE S256).
- `POST /oauth/token` — one-time authorization-code exchange.

Passwords are hashed with scrypt. Refresh tokens are random opaque values stored only as SHA-256 hashes and rotated on use. Authorization codes expire after five minutes, are single-use, and are bound to the exact redirect URI and PKCE challenge. Security headers and endpoint rate limits are enabled.

## Configuration

Copy `.env.example` to the deployment environment. Never commit real credentials.

- `DATABASE_URL`: PostgreSQL connection string.
- `JWT_SECRET`: at least 32 random bytes.
- `OAUTH_CLIENT_ID`: public Android OAuth client ID; default `xasi-android`.
- `OAUTH_REDIRECT_URIS`: exact registered app callback URI; default `xasi://oauth/callback`.
- `CORS_ORIGINS`: comma-separated allowed browser origins.

The Android client ID is public and is not an app secret. The Android package ID remains a separate identifier. The redirect URI must exactly match the Android deep-link intent filter before login is enabled in the app.

## Database and run

Requires Node.js 22+ and PostgreSQL 14+.

```sh
npm install
npm run build
npm run migrate
npm start
```

Migrations are versioned and applied once using the `schema_migrations` table. Run migrations as a deployment/release step before starting new application versions.

## Deployment state

The backend source and container build are prepared. Public API/OAuth URLs are deliberately not stated until a real service and database have been provisioned and deployed. Do not place production secrets in GitHub source files or APK build logs.

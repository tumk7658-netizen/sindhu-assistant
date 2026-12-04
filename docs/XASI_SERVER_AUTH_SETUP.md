# XASI server authentication configuration

## Current implementation

- The Android deep-link scheme comes from the Expo app scheme (`sindhuassistant`), not the old generated `manus...` scheme.
- The app opens the configured OAuth portal, receives the `code` and `state` deep link, exchanges them through `GET /api/oauth/mobile`, and stores the returned session JWT in Android SecureStore.
- The root layout handles both cold-start and warm-start OAuth callback URLs.
- The home screen checks `GET /api/auth/status` and `GET /api/auth/me`; status returns booleans only and never exposes credentials.
- Master authorization remains server-side and is based on the authenticated OAuth `openId` matching `OWNER_OPEN_ID`. A local first-user profile does not grant Master access.

## Required deployment configuration

Configure these values in the deployment/build environment; never commit secrets:

### Android / Expo build environment
- `EXPO_PUBLIC_API_BASE_URL`: public HTTPS base URL of the deployed XASI API (required on Android; native fetch cannot use a relative URL).
- `EXPO_PUBLIC_OAUTH_PORTAL_URL`: OAuth portal base URL.
- `EXPO_PUBLIC_APP_ID`: OAuth application/project ID.

### Backend environment
- `MANUS_PROJECT_ID` (or `VITE_APP_ID`): same project ID as the Expo app.
- `MANUS_OAUTH_API_URL` (or `OAUTH_SERVER_URL`): OAuth API endpoint base URL.
- `MANUS_JWT_SECRET` (or `JWT_SECRET`): strong private session-signing secret.
- `DATABASE_URL`: MySQL connection string.
- `OWNER_OPEN_ID`: exact OAuth openId of the owner account; never put a guessed value here.
- `MANUS_OAUTH_PORTAL_URL` (or `OAUTH_PORTAL_URL`): portal base URL, used for deployment readiness diagnostics.

The OAuth app registration must allow the exact redirect URI generated from the Android scheme, for example `sindhuassistant://oauth/callback` (confirm the exact Expo-generated URI in the installed build and register that exact value with the provider).

## Verification

After deployment, request `https://YOUR_API_HOST/api/health` and `https://YOUR_API_HOST/api/auth/status`. The latter must report all required configuration booleans as true. Then sign in on Android and confirm `/api/auth/me` returns the authenticated OAuth user. A successful local profile load is not server authentication.

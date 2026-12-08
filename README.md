# Sindhu Assistant

Android application source and XASI backend service.

## Backend deployment

The backend is maintained in `backend/`. Railway must use this directory as its root directory.

- Build command: `npm install --no-audit --no-fund && npm run build`
- Start command: `npm start`
- Health check: `/health`

The backend start command runs the compiled Node.js API service. It does not start Expo.

See [backend/README.md](backend/README.md) for API endpoints, environment variables, database setup, and deployment notes.

## Mobile application

The Android application source and its native build configuration remain in this repository. Mobile build tooling is separate from the Railway backend service.

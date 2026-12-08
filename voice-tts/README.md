# XASI Mithi v2 Flash voice service

Optional CPU-only TTS microservice for XASI. It exposes one authenticated endpoint used by the Node backend at `POST /api/sindhu/speak`.

## Model

- Model: `Oomni/mithi-v2-flash`
- License: Apache-2.0 (retain upstream license and acknowledgements)
- Tamil and English; female voices: Charvi, Ahana, Vaidehi, Malini, Jahnavi
- Approximately 199 MB model weights; CPU inference is supported.
- Upstream reports about 3 seconds per 15-word sentence on a 4-thread AMD EPYC CPU. Slower CPUs take longer.
- Upstream limitation: voice intonation/emotion can sound flatter than natural human speech; no published MOS evaluation.

## Run

Build this directory as a separate Railway service using this Dockerfile. Set:
- `TTS_API_KEY`: long random secret; also set the same value as a sealed Railway variable on the Node backend.
- `TTS_THREADS`: optional, defaults to 4.

The container downloads model weights at image build time. This requires a large build and runtime memory footprint. Confirm Railway plan limits and cost before deploying; do not attach this service to a paid plan without approval.

## API

- `GET /health`: model service readiness.
- `POST /synthesize`: Bearer-authenticated JSON `{ "text": "...", "language": "ta", "voice": "ahana" }`; returns 24 kHz WAV.

The app loads the model lazily on first synthesis. Keep exactly one worker to avoid loading multiple copies into RAM.

## Voice audition

Run `voice_audition.py` from the downloaded model directory after installing the same dependencies. It writes the same Tamil, Tanglish and English scripts for all five female voices. Listen to all 15 WAVs and choose the best; no voice is selected automatically by a text score.

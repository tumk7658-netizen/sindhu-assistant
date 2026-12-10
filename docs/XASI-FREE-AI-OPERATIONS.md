# XASI free AI operating limits

Updated: 2026-12-10

## Active design

- Primary online provider: Groq API.
- Default chat model: `openai/gpt-oss-120b`.
- Default hosted transcription fallback: `whisper-large-v3-turbo`.
- No Gemini, ChatGPT, NVIDIA NIM, or paid provider is configured as an automatic fallback.
- API credentials stay in Railway service variables. They must never be stored in the Android APK, Git, app logs, or client-side JavaScript.

## Provider quota reality

Groq's published rate-limit documentation lists the following baseline limits for GPT-OSS 120B on its free usage tier: 30 requests/minute, 1,000 requests/day, 8,000 tokens/minute and 200,000 tokens/day. The exact active values for the linked Groq organization are shown in its account Limits page and may differ. A 429 response must be treated as quota/rate exhaustion, not retried in a tight loop.

XASI deliberately uses lower application-side ceilings: 25 chat requests/minute and 950/day per running backend instance. These guardrails leave headroom under the published provider baseline, but they do not increase Groq's quota. The Groq organization limit remains shared by every device using the same API key.

## Four-hour usage planning

The number of turns is only one part of the limit. Prompt, history, reasoning and generated answer tokens all count. Approximate planning examples:

| Average turn interval over 4 hours | Approximate requests |
| --- | ---: |
| 60 seconds | 240 |
| 30 seconds | 480 |
| 15 seconds | 960 |

At 960 turns, the published 1,000 daily request allowance leaves almost no headroom, and the 200,000-token daily ceiling may be reached first. With an average of 500 total tokens per turn, 200,000 tokens supports roughly 400 turns. Actual token use varies. The app therefore keeps recent history short and caps generated answers at 300 tokens; long answers and long context consume the shared quota faster.

A four-hour session cannot be guaranteed on a free hosted tier. For long sessions, keep voice activity detection and transcription on-device where possible, avoid sending partial speech, send one completed utterance per turn, and keep local device commands local.

## App behavior on quota exhaustion

- HTTP 429 is surfaced as a clear quota message.
- Respect `Retry-After` when supplied.
- Do not repeatedly retry the same request.
- Never switch to a paid provider automatically.
- Existing local app/device commands and the existing Android voice engine remain separate from cloud AI.
- A general-purpose on-device LLM is not yet integrated. Do not label the current deterministic command engine as a local LLM.

## Deployment checklist

1. Create a Groq API key in the owner's Groq account.
2. Add it to Railway as the secret `GROQ_API_KEY`; do not paste it into GitHub or the APK.
3. Leave `AI_PROVIDER=groq`, `GROQ_BASE_URL=https://api.groq.com/openai/v1`, and `GROQ_MODEL=openai/gpt-oss-120b`.
4. Verify `GET /health` reports `aiConfigured: true` without exposing the key.
5. Sign in and call `GET /api/sindhu/status`.
6. Run Tamil, Tanglish and English chat checks and record latency and usage.
7. Verify a deliberately invalid or exhausted provider response is handled without any paid fallback.
8. Check the actual Groq Limits page before the four-hour device test.

## Remaining on-device work

Shruti Tamil and Mithi TTS are still separate native integration tasks. The current app uses its existing Android/Dolphin voice module and Expo speech path. Do not replace those paths until Shruti and Mithi each pass a target-device test. A local general LLM requires a compatible Android runtime, a model sized for the phone's RAM, checksum-verified download, cancellation and lifecycle handling, thermal/battery tests, and an offline quality test. That work is not represented as complete by this backend change.

import hmac
import io
import os
import sys
from functools import lru_cache

import numpy as np
import soundfile as sf
import torch
from fastapi import FastAPI, Header, HTTPException, Query
from fastapi.responses import Response
from pydantic import BaseModel, Field

MODEL_DIR = os.getenv("MITHI_MODEL_DIR", "/models/mithi-v2-flash")
VOICE_KEY = os.getenv("TTS_API_KEY", "")
torch.set_num_threads(max(1, min(int(os.getenv("TTS_THREADS", "4")), 4)))

app = FastAPI(title="XASI Mithi Tamil TTS", docs_url=None, redoc_url=None)


class SynthesisRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4000)
    language: str = Field(default="ta", pattern="^(ta|en)$")
    voice: str = Field(default="ahana", pattern="^(charvi|ahana|vaidehi|malini|jahnavi)$")


@lru_cache(maxsize=1)
def load_model():
    sys.path.insert(0, MODEL_DIR)
    from run import Mithi
    return Mithi(device="cpu")


@app.get("/health")
def health():
    return {"status": "ok", "model": "mithi-v2-flash", "loaded": load_model.cache_info().currsize > 0}


@app.get("/synthesize")
def synthesize_get(
    text: str = Query(min_length=1, max_length=4000),
    language: str = Query(default="ta", pattern="^(ta|en)$"),
    voice: str = Query(default="ahana", pattern="^(charvi|ahana|vaidehi|malini|jahnavi)$"),
    authorization: str | None = Header(default=None),
):
    payload = SynthesisRequest(text=text, language=language, voice=voice)
    return synthesize(payload, authorization)


@app.post("/synthesize")
def synthesize(payload: SynthesisRequest, authorization: str | None = Header(default=None)):
    if not VOICE_KEY:
        raise HTTPException(status_code=503, detail="TTS_API_KEY is not configured")
    supplied = authorization.removeprefix("Bearer ").strip() if authorization else ""
    if not hmac.compare_digest(supplied, VOICE_KEY):
        raise HTTPException(status_code=401, detail="Unauthorized")
    try:
        tts = load_model()
        audio = np.asarray(tts.synthesize(payload.text, lang=payload.language, voice=payload.voice), dtype=np.float32)
        if audio.size == 0 or audio.size > 24_000_000:
            raise ValueError("Invalid generated audio length")
        output = io.BytesIO()
        sf.write(output, audio, 24000, format="WAV", subtype="PCM_16")
        return Response(content=output.getvalue(), media_type="audio/wav", headers={"Cache-Control": "no-store"})
    except Exception as exc:
        # Do not return model paths, secrets, or internal exception details to clients.
        print(f"Mithi synthesis failed: {type(exc).__name__}", flush=True)
        raise HTTPException(status_code=502, detail="Speech synthesis failed") from exc

"""Generate identical Tamil/Tanglish samples for every Mithi female voice.

Run from the downloaded Oomni/mithi-v2-flash model directory:
  python /app/voice_audition.py
The output WAVs are for human listening comparison; this script does not rank voices.
"""
import os
import sys
import torch
sys.path.insert(0, os.getenv("MITHI_MODEL_DIR", "/models/mithi-v2-flash"))
from run import Mithi

torch.set_num_threads(max(1, min(int(os.getenv("TTS_THREADS", "4")), 4)))
tts = Mithi(device="cpu")
samples = [
    ("ta", "வணக்கம்! எப்படி இருக்கீங்க? நம்ம XASI ready. என்ன help வேணும்னு சொல்லுங்க."),
    ("ta", "சரி, நான் இதை check பண்ணிட்டு, result வந்ததும் உங்களுக்கு update பண்றேன்."),
    ("en", "Hello! I'm XASI. What would you like me to do today?"),
]
for voice in ("charvi", "ahana", "vaidehi", "malini", "jahnavi"):
    for index, (language, text) in enumerate(samples, start=1):
        audio = tts.synthesize(text, lang=language, voice=voice)
        tts.save(audio, f"xasi-{voice}-{language}-{index}.wav")
        print(f"created xasi-{voice}-{language}-{index}.wav")

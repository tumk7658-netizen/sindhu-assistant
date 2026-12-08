FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    MITHI_MODEL_DIR=/models/mithi-v2-flash \
    TTS_THREADS=4

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends espeak-ng libsndfile1 git && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu "torch>=2.4" && \
    pip install --no-cache-dir -r requirements.txt

RUN python -c "from huggingface_hub import snapshot_download; snapshot_download(repo_id='Oomni/mithi-v2-flash', local_dir='/models/mithi-v2-flash')"

COPY app.py .
EXPOSE 8080
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8080", "--workers", "1"]

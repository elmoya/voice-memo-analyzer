#!/bin/sh
set -e

MODEL_PATH="/models/ggml-large-v3.bin"
MODEL_URL="https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3.bin"

if [ ! -f "$MODEL_PATH" ]; then
  echo "==> Model not found at $MODEL_PATH"
  echo "==> Downloading ggml-large-v3.bin (~3.1 GB) — one-time download..."
  wget --no-verbose --show-progress \
    -O "${MODEL_PATH}.tmp" "$MODEL_URL" \
    && mv "${MODEL_PATH}.tmp" "$MODEL_PATH"
  echo "==> Download complete."
fi

echo "==> Starting whisper.cpp server on :8080 ..."
exec /app/whisper-server \
  -m "$MODEL_PATH" \
  --host 0.0.0.0 \
  --port 8080

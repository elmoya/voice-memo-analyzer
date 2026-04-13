# 13 · Developer Onboarding Guide

Step-by-step guide to getting Voice Memo Analyzer running from a fresh clone. Assumes zero prior setup of the project itself, but expects the host machine already has Docker and an NVIDIA GPU.

## Prerequisites

Check each of these **before** cloning the repo. Most onboarding failures come from one of these being missing.

### 1. NVIDIA GPU + drivers

```bash
nvidia-smi
```

Should print a table with your GPU. If the command is missing or errors, install the NVIDIA drivers for your OS first.

### 2. Docker Engine + NVIDIA Container Toolkit

```bash
docker --version
docker compose version
docker run --rm --gpus all nvidia/cuda:12.3.0-base-ubuntu22.04 nvidia-smi
```

The last command should print the same GPU table, this time from inside a container. If it fails with "unknown runtime" or similar, install the NVIDIA Container Toolkit per the official NVIDIA docs and restart Docker.

On Windows/Mac: Docker Desktop bundles GPU support — make sure WSL2 is enabled and the NVIDIA driver is installed on the Windows host (not inside WSL).

### 3. Ollama on the host

```bash
ollama --version
ollama list
```

If the first command is missing, install Ollama from [ollama.com](https://ollama.com). It runs as a background service; no action needed after install except pulling the model.

### 4. Pull the LLM model

```bash
ollama pull gemma4:e4b-it-q4_K_M
```

This downloads ~3–4 GB. Do it **before** running `docker compose up` — otherwise the first API call will fail with an opaque "model not found" error from Ollama.

Confirm:

```bash
ollama list
# should show gemma4:e4b-it-q4_K_M in the output
```

## First run

```bash
git clone <repo-url> voice-memo-analyzer
cd voice-memo-analyzer
cp .env.example .env
docker compose up
```

First run downloads:

- The whisper.cpp CUDA image (~2–3 GB)
- The `ggml-large-v3` whisper model (~3 GB, into the whisper container)
- Node dependencies for `api` and `frontend` (during image build)

Expect several minutes of setup depending on connection speed.

## Verify

With `docker compose up` running, in another terminal:

```bash
curl http://localhost:3000/health
```

Expected:

```json
{
  "status": "ok",
  "whisper": "up",
  "ollama": "up",
  "database": "up",
  "ollama_model": "gemma4:e4b-it-q4_K_M"
}
```

If any dependency is `"down"`, see the troubleshooting section before moving on.

Open the UI at [http://localhost:5173](http://localhost:5173) and drop a short audio file (`.mp3`, `.aac`, or `.m4a` — 10–20 seconds is fine) on the upload zone. It should transcribe, analyze, and appear in the recording list within a minute or two.

## Troubleshooting

### `whisper: "down"`

- `docker compose logs whisper` — look for "CUDA device not found" (driver/toolkit issue on the host) or model-load errors (image was built without the model file).
- Try `docker run --rm --gpus all nvidia/cuda:12.3.0-base-ubuntu22.04 nvidia-smi` to confirm Docker can see the GPU at all.
- Confirm the `deploy.resources.reservations.devices` block in [`../docker-compose.yml`](../docker-compose.yml) is present — see [`02-docker-infrastructure.md`](02-docker-infrastructure.md).

### `ollama: "down"`

- `ollama list` on the host — if the command fails, Ollama isn't running. Start it (platform-dependent; on Windows/Mac it usually auto-starts after install).
- From inside the `api` container:
  ```bash
  docker compose exec api sh -c 'curl -v http://host.docker.internal:11434/api/tags'
  ```
  If that hangs, `host.docker.internal` isn't mapped. On Linux, check the `extra_hosts: ["host.docker.internal:host-gateway"]` line in `docker-compose.yml`.

### Analysis fails with "model not found"

- `ollama pull gemma4:e4b-it-q4_K_M` on the host.
- Confirm `OLLAMA_MODEL` in `.env` exactly matches a name from `ollama list`. Typos here are a common cause.

### `database: "down"`

- The `db-data` volume is probably read-only, or the `api` container can't write to it. Worst-case reset:
  ```bash
  docker compose down -v
  ```
  This **destroys all recordings**. Only do it if you have nothing to lose.

### Container rebuild after dependency changes

Any change to `backend/package.json` or `frontend/package.json`:

```bash
docker compose build --no-cache api frontend
docker compose up
```

### Stale `.env`

If you updated `.env` but the backend still sees old values:

```bash
docker compose up --force-recreate api
```

`docker compose up` alone reuses the existing container if the image hasn't changed, and the existing container keeps its original environment.

## Useful commands

```bash
# Tail backend logs
docker compose logs -f api

# Run backend tests
docker compose exec api npm run test

# Open a shell inside the api container
docker compose exec api sh

# Reset everything (destructive — wipes DB and uploads)
docker compose down -v
```

## Where to go next

- Intended behavior of each service: start at [`00-project-overview.md`](00-project-overview.md) and work forward.
- Adding an API endpoint: [`04-api-design.md`](04-api-design.md) + [`05-swagger.md`](05-swagger.md).
- Changing the DB schema: [`03-database-schema.md`](03-database-schema.md).
- Writing tests: [`11-unit-testing.md`](11-unit-testing.md).

---

**Status:** `draft`

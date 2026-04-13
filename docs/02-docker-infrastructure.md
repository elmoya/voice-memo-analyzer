# 02 · Docker & Infrastructure Setup

This document describes the `docker-compose.yml` layout, GPU passthrough for whisper.cpp, the internal network, and how the backend reaches Ollama on the host machine.

## Services

The stack has three containers plus two named volumes:

| Service | Image | Port | Purpose |
|---|---|---|---|
| `api` | local build (NestJS) | `3000` | REST API |
| `frontend` | local build (Vite) | `5173` | Dev UI |
| `whisper` | whisper.cpp CUDA image | `8080` | Transcription |
| `db-data` (volume) | — | — | SQLite file |
| `uploads` (volume) | — | — | Processed `.mp3` storage (AAC / M4A uploads converted here) |

Ollama is **not** in the compose file. It runs on the host — see [`01-architecture.md`](01-architecture.md).

## `docker-compose.yml` sketch

```yaml
services:
  api:
    build:
      context: ./backend
      dockerfile: Dockerfile
    ports: ["3000:3000"]
    env_file: .env
    volumes:
      - ./backend:/app          # source bind-mount for hot reload (dev)
      - /app/node_modules       # keep container node_modules isolated
      - db-data:/app/data
      - uploads:/app/uploads
    depends_on: [whisper]
    extra_hosts:
      - "host.docker.internal:host-gateway"   # required on Linux
    restart: unless-stopped

  whisper:
    build:
      context: ./whisper        # custom CUDA build (see whisper/Dockerfile)
      dockerfile: Dockerfile
    ports: ["8080:8080"]
    volumes:
      - whisper-models:/models
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: [gpu]
    restart: unless-stopped

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    ports: ["5173:5173"]
    env_file: .env
    volumes:
      - ./frontend:/app         # source bind-mount for Vite HMR (dev)
      - /app/node_modules
    restart: unless-stopped

volumes:
  db-data:
  uploads:
  whisper-models:
```

Environment variables are loaded via `env_file: .env` — see [`12-env-variables.md`](12-env-variables.md).

**Note on Vite HMR on Windows/WSL2:** inotify events from the Windows host don't propagate reliably into the Linux container. The frontend `vite.config.ts` uses `server.watch.usePolling: true` to work around this — file changes are detected by polling every 1 second.

## GPU passthrough

The `whisper` service requests `nvidia` devices via `deploy.resources.reservations.devices`. Requirements on the host:

1. NVIDIA driver installed and working (`nvidia-smi` on the host prints a GPU table).
2. NVIDIA Container Toolkit installed (`docker run --rm --gpus all nvidia/cuda:12.3.0-base-ubuntu22.04 nvidia-smi` prints the same table from inside a container).
3. Docker Engine 19.03+.

Docker Desktop on Windows/Mac bundles all of this if WSL2 is enabled and the Windows NVIDIA driver is installed. On Linux, the toolkit is a separate install.

The `whisper` image is built from `whisper/Dockerfile` — a two-stage build that compiles whisper.cpp from source against CUDA 12.6, using `cmake -DGGML_CUDA=ON`. The binary lands at `/app/whisper-server` in the runtime stage. The model file is downloaded on first run by `whisper/entrypoint.sh` into the `whisper-models` volume.

If `docker compose up whisper` starts but the container immediately logs "CUDA device not found" — the problem is on the host, not in the compose file. See troubleshooting in [`13-developer-onboarding.md`](13-developer-onboarding.md).

## Networking

**Container → container.** Services reach each other by service name on Docker's default bridge network. `api` reaches `whisper` at `http://whisper:8080`.

**Container → host (Ollama).** `host.docker.internal` resolves to the host machine. On Linux, the `extra_hosts: ["host.docker.internal:host-gateway"]` line under the `api` service is required; on Docker Desktop (Windows/Mac) it works out of the box. This is the only path by which the backend reaches Ollama — see [`08-analysis-service.md`](08-analysis-service.md).

**Browser → container.** Exposed ports (`3000`, `5173`, `8080`) bind to `localhost` on the host. The browser hits `http://localhost:3000` directly. Note that `VITE_API_URL=http://localhost:3000` uses `localhost`, not the `api` service name — because the browser runs on the host, not inside the Docker network.

## Volumes

- **`db-data`** — holds the SQLite file at `/app/data/db.sqlite`. Persists across container restarts and image rebuilds.
- **`uploads`** — holds processed `.mp3` files at `/app/uploads`. `.aac` and `.m4a` uploads are converted to `.mp3` by ffmpeg before being written here; the temporary source file is deleted immediately after conversion. Persists so a user can keep their audio files across restarts; a "re-analyze" feature is a possible future direction.

Named volumes (not bind mounts) are used deliberately: the SQLite file does not land inside the working tree, so it's not accidentally committed or wiped by `git clean`. Backup strategy lives in [`14-build-deployment.md`](14-build-deployment.md).

## First-time bring-up

```bash
cp .env.example .env
# Pull the LLM on the host (this is a user action — NOT a docker command, NOT managed by this repo)
ollama pull gemma4:e4b-it-q4_K_M
docker compose up
# Verify
curl http://localhost:3000/health
```

If `/health` returns `"ollama": "down"`, the container can't reach the host Ollama. Debug sequence:

1. `ollama list` on the host — is Ollama actually running and the model pulled?
2. From inside the `api` container: `docker compose exec api sh -c 'curl -v http://host.docker.internal:11434/api/tags'`. If that hangs, `host.docker.internal` isn't resolving — on Linux, check `extra_hosts`.

## What this doc deliberately does not cover

- Production image builds (multi-stage Dockerfiles, Caddy/nginx for the frontend) — see [`14-build-deployment.md`](14-build-deployment.md).
- Individual env var meanings — see [`12-env-variables.md`](12-env-variables.md).
- Backend module internals — see [`06-backend-modules.md`](06-backend-modules.md).

---

**Status:** `draft`

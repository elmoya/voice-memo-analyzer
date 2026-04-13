# 12 · Environment Variables Reference

Every `.env` variable used across the backend, frontend, and Docker compose file. Copy [`.env.example`](#envexample-template) to `.env` before running the stack. Never commit `.env`.

## Backend (`api` container)

| Variable | Default | Required | Notes |
|---|---|---|---|
| `NODE_ENV` | `development` | no | Set to `production` to disable TypeORM `synchronize` |
| `PORT` | `3000` | no | HTTP port inside the container |
| `DB_PATH` | `/app/data/db.sqlite` | no | SQLite file path — must be under a mounted volume |
| `UPLOAD_DIR` | `/app/uploads` | no | Processed `.mp3` storage (`.aac` / `.m4a` uploads converted here) — must be under a mounted volume |
| `WHISPER_URL` | `http://whisper:8080` | yes | Internal Docker network URL for whisper.cpp |
| `WHISPER_TIMEOUT_MS` | `900000` (15 min) | no | Transcription HTTP timeout |
| `OLLAMA_URL` | `http://host.docker.internal:11434` | yes | Host machine URL for Ollama |
| `OLLAMA_MODEL` | `gemma4:e4b-it-q4_K_M` | no | Must be pulled on the host first (`ollama pull <model>`) |
| `OLLAMA_TIMEOUT_MS` | `600000` (10 min) | no | Analysis HTTP timeout |
| `LOG_LEVEL` | `info` | no | NestJS logger level |

## Frontend (`frontend` container / Vite build)

| Variable | Default | Required | Notes |
|---|---|---|---|
| `VITE_API_URL` | `http://localhost:3000` | yes | Reached from the user's **browser**, not from inside the container — use `localhost`, not the `api` service name |

Vite only exposes variables prefixed with `VITE_` to the client bundle. The value is **baked in at build time** — changing it requires rebuilding the frontend image ([`14-build-deployment.md`](14-build-deployment.md)).

## Docker Compose

| Variable | Default | Notes |
|---|---|---|
| `COMPOSE_PROJECT_NAME` | directory name | Optional override for named volumes / container prefixes |

## `.env.example` template

```bash
# ---- Backend ----
NODE_ENV=development
PORT=3000
DB_PATH=/app/data/db.sqlite
UPLOAD_DIR=/app/uploads

WHISPER_URL=http://whisper:8080
WHISPER_TIMEOUT_MS=900000

OLLAMA_URL=http://host.docker.internal:11434
OLLAMA_MODEL=gemma4:e4b-it-q4_K_M
OLLAMA_TIMEOUT_MS=600000

LOG_LEVEL=info

# ---- Frontend ----
VITE_API_URL=http://localhost:3000
```

## Rules

1. **Defaults in code, not in compose.** Sensible defaults live in the service that reads them (via `ConfigModule.forRoot` or `process.env.X ?? 'default'`). The compose file only overrides where needed.
2. **Never commit `.env`.** Only `.env.example` ships in the repo. The `.gitignore` must include `.env`.
3. **No secrets in v1.** Everything in this file is non-sensitive because the app is local-only and has no third-party API keys. If future features introduce secrets, move them to a real secrets mechanism — don't jam them into `.env.example`.
4. **Update this doc whenever a new env var is read anywhere in the stack.** An env var that isn't documented here is considered a bug.
5. **Don't read `process.env` directly outside of bootstrap code.** Prefer `ConfigService.get(...)` so tests can inject fake values. The service sketches in [`07-transcription-service.md`](07-transcription-service.md) and [`08-analysis-service.md`](08-analysis-service.md) read env directly for brevity — in real implementation, funnel through `ConfigService`.

---

**Status:** `draft`

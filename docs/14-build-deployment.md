# 14 · Build & Deployment Guide

"Deployment" is mildly aspirational for a single-user local app. This doc covers production-style Docker image builds, env-var handling outside dev mode, backup/restore of the SQLite volume, and how to swap the whisper or Ollama model without rebuilding the stack.

## Production vs development modes

There is no separate "production" environment. The same `docker-compose.yml` runs everywhere, with behavior keyed off `NODE_ENV`:

| Setting | Development | Production |
|---|---|---|
| `NODE_ENV` | `development` | `production` |
| TypeORM `synchronize` | `true` (schema rebuilt from entities) | `false` (explicit migrations) |
| NestJS logger | verbose | warn + error |
| Vite | dev server on `:5173` | static build served by Caddy (or nginx) |
| Source maps | inline | separate files, not served |

## Multi-stage Dockerfiles

### `backend/Dockerfile`

```dockerfile
FROM node:20-alpine AS deps
RUN apk add --no-cache ffmpeg   # required for AAC / M4A → MP3 conversion
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM node:20-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:20-alpine AS runtime
RUN apk add --no-cache ffmpeg   # required for AAC / M4A → MP3 conversion
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package*.json ./
RUN mkdir -p /app/data /app/uploads
EXPOSE 3000
CMD ["node", "dist/main.js"]
```

Three stages keep the final image small: only `node_modules` and the compiled `dist/` ship, not the TypeScript sources or dev dependencies.

### `frontend/Dockerfile`

```dockerfile
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM caddy:alpine AS runtime
COPY --from=build /app/dist /srv
COPY Caddyfile /etc/caddy/Caddyfile
EXPOSE 80
```

`VITE_API_URL` is **baked into the bundle at build time** — Vite resolves `import.meta.env.VITE_API_URL` during the build, not at runtime. If the API URL needs to change, rebuild the frontend image. Pass it via `--build-arg VITE_API_URL=...` in the compose file.

## Building production images

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml build
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

A `docker-compose.prod.yml` override file (not yet written — add it alongside the base file when production mode is actually needed) sets `NODE_ENV=production`, removes the source-mount volumes used in dev, and points the frontend at production Caddy instead of the Vite dev server.

## Environment variables in production

Same `.env` mechanism as dev — see [`12-env-variables.md`](12-env-variables.md). For a "real" deployment (a personal home server, for example):

- Keep `.env` on disk with restricted permissions: `chmod 600 .env`.
- Never commit `.env` — the `.gitignore` must list it.
- No secrets manager is used in v1 because the app has no secrets to manage. If that ever changes, move secrets out of `.env` and use a real mechanism.

## SQLite backup

The database lives in the `db-data` named volume. Backup and restore are `docker volume` operations, not file-copy operations.

### Backup

```bash
# Create a timestamped tarball of the volume contents
docker run --rm \
  -v voice-memo-analyzer_db-data:/data:ro \
  -v "$(pwd)":/backup \
  alpine tar czf /backup/db-$(date +%Y%m%d-%H%M%S).tar.gz -C /data .
```

The `voice-memo-analyzer_` prefix is the default Compose project name (folder name). If you've overridden it via `COMPOSE_PROJECT_NAME`, adjust accordingly.

### Restore

```bash
# Stop the api so the DB isn't open
docker compose stop api

# Wipe the volume
docker run --rm -v voice-memo-analyzer_db-data:/data alpine sh -c 'rm -rf /data/*'

# Extract the backup
docker run --rm \
  -v voice-memo-analyzer_db-data:/data \
  -v "$(pwd)":/backup \
  alpine tar xzf /backup/db-YYYYMMDD-HHMMSS.tar.gz -C /data

docker compose start api
```

The `uploads` volume can be backed up the same way if you want to preserve the processed `.mp3` files alongside the DB rows. (`.aac` and `.m4a` uploads are converted to `.mp3` before storage, so only `.mp3` files accumulate here.)

## Swapping the LLM model

```bash
# On the host
ollama pull <new-model>

# In .env
OLLAMA_MODEL=<new-model>

# Restart just the api
docker compose restart api
```

No rebuild needed. The backend re-reads `OLLAMA_MODEL` on startup.

**Caveat:** the prompt in [`08-analysis-service.md`](08-analysis-service.md) is tuned for Gemma 4. Other models (especially smaller ones) may produce worse JSON conformance. Monitor for `MalformedAnalysisError` in the backend logs after a model swap — if they start appearing, the prompt probably needs adjusting or the model isn't a good fit.

## Swapping the whisper model

More involved than the LLM swap because the model file lives inside the whisper container:

1. Pick a new model file (e.g. `ggml-medium.bin`, `ggml-large-v2.bin`).
2. Either bake it into a custom whisper image (edit `whisper/Dockerfile`) or mount it at runtime via a volume and pass `--model /models/ggml-medium.bin` in the compose command.
3. `docker compose up --build whisper`.

Update [`07-transcription-service.md`](07-transcription-service.md) if the model change affects transcript quality expectations. Do not swap the whisper model as a routine operation — the default `large-v3` was chosen deliberately.

## Updating the app

```bash
git pull
docker compose build
docker compose up -d
```

Once `synchronize: false` is the default (production), schema migrations must be applied before restarting the api:

```bash
docker compose run --rm api npm run typeorm migration:run
docker compose up -d api
```

## Production-ish checklist

Before declaring a build "real" for day-to-day use:

- [ ] `NODE_ENV=production` set
- [ ] TypeORM `synchronize: false`
- [ ] Explicit migrations checked in and tested
- [ ] `.env` has `chmod 600`
- [ ] Backup cron job for the `db-data` volume
- [ ] Health endpoint monitored (even just a local cron `curl` that pings you on failure)
- [ ] Log rotation configured — `docker compose` logs grow unbounded by default

None of this is required for "I'm running it on my own laptop for myself" usage.

---

**Status:** `draft`

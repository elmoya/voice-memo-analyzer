# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository Rules

- NEVER push code to the remote repository automatically. Always ask for explicit permission before running `git push`.
- NEVER create git commits automatically. Always ask for explicit permission before running `git commit`.
- All `npm` / `node` commands must run inside Docker (see `docker-compose.yml`), never on the host.
- NEVER run `ollama` commands — Ollama runs on the host machine and is not managed by this repo.

## Project Overview

**Voice Memo Analyzer** is a fully local, GPU-accelerated app for transcribing and analyzing voice memos recorded on a phone. Accepted formats: `.mp3`, `.aac`, and `.m4a` (AAC in an MP4 container — the default for iPhone Voice Memos). Non-MP3 uploads are converted to MP3 server-side via ffmpeg before transcription.

- **Backend**: NestJS (TypeScript) REST API — handles file upload, orchestrates transcription and analysis, persists results.
- **Frontend**: React TypeScript (Vite) — upload UI, progress tracking, transcript/summary viewer, recording history with search.
- **Transcription**: `whisper.cpp` running as an HTTP server inside Docker with GPU passthrough (`localhost:8080`).
- **LLM Analysis**: Ollama running on the **host machine** (`host.docker.internal:11434`) — NOT in Docker.
- **Database**: SQLite via TypeORM, persisted as a Docker volume.

Everything runs locally. No data leaves the machine.

## Architecture

```
frontend  (React TS, :5173)
    │  HTTP
backend   (NestJS, :3000)
    ├── TranscriptionService  →  whisper.cpp (:8080, Docker, GPU)
    ├── AnalysisService       →  Ollama (:11434, host machine)
    └── RecordingService      →  SQLite (Docker volume)
```

## Repo Structure

```
voice-memo-analyzer/
├── backend/
│   └── src/
│       ├── audio/              ← file upload + pipeline orchestration
│       ├── transcription/      ← whisper.cpp HTTP client
│       ├── analysis/           ← Ollama HTTP client + prompt logic
│       ├── recordings/         ← TypeORM entity, CRUD, search
│       ├── health/             ← connectivity checks for whisper + Ollama
│       └── app.module.ts
├── frontend/
│   └── src/
│       ├── pages/              ← Dashboard, RecordingList, RecordingDetail
│       ├── components/         ← UploadZone, ProgressStepper, TranscriptViewer, etc.
│       └── api/                ← Axios instance + React Query hooks
├── docs/                       ← project documentation (index lives in README.md)
├── docker-compose.yml
└── .env.example
```

## Working in this Repo

- Before modifying any service, read the corresponding doc under `docs/` first. The docs are the source of truth for intended behavior.
- Reference code locations as `file:line` (e.g. `backend/src/transcription/transcription.service.ts:42`) so the user can jump to them.
- When changing the API (adding/modifying endpoints), always update: the controller, the DTO, the Swagger decorators, and `docs/04-api-design.md`.
- When changing the DB schema, always update: the TypeORM entity, any affected service, and `docs/03-database-schema.md`.
- When changing the LLM prompt or response parsing in `AnalysisService`, always verify that Gemma 4 thinking blocks (`<|think|>...<|/think|>`) are stripped before JSON parsing. Update `docs/08-analysis-service.md` accordingly.
- When adding a new frontend component, place it in `frontend/src/components/` and document props in `docs/10-frontend-components.md`.

## Key Services

### whisper.cpp (Transcription)
- Runs in Docker on port `8080` with `--gpus all` for CUDA access.
- Accepts `multipart/form-data` POST to `/inference` with the `.mp3` file. (`.aac` and `.m4a` uploads are converted to `.mp3` by `AudioService` via ffmpeg before being sent to whisper.)
- Model: `large-v3`. Do not change the model without updating `docs/07-transcription-service.md`.
- If the container is unhealthy, check GPU driver availability on the host first.

### Ollama (LLM Analysis)
- Runs on the **host machine**, NOT in Docker.
- Reachable from inside Docker at `host.docker.internal:11434`.
- Default model: `gemma4:e4b-it-q4_K_M` — configured via `OLLAMA_MODEL` in `.env`.
- This model uses ~3–4GB VRAM (Q4 quantized), leaving plenty of headroom alongside whisper.cpp.
- **Thinking blocks**: Gemma 4 E4B may emit `<|think|>...<|/think|>` reasoning blocks before the final answer. The `AnalysisService` must strip these before parsing JSON — see `backend/src/analysis/analysis.service.ts`.
- To change models: update `.env` only — no code changes needed.
- Do NOT attempt to start, stop, or manage Ollama from within this repo.

### SQLite (Database)
- File stored at `DB_PATH` (default: `/app/data/db.sqlite`) inside the `api` container.
- Mounted as a named Docker volume — data persists across container restarts.
- Migrations are handled by TypeORM `synchronize: true` in development. Do not enable in production.

## Environment Variables

All variables are documented in `docs/12-env-variables.md`. Copy `.env.example` to `.env` before running the stack. Never commit `.env`.

Key variables:

| Variable | Default | Notes |
|---|---|---|
| `WHISPER_URL` | `http://whisper:8080` | Internal Docker network |
| `OLLAMA_URL` | `http://host.docker.internal:11434` | Host machine |
| `OLLAMA_MODEL` | `gemma4:e4b-it-q4_K_M` | Must be pulled on host first |
| `UPLOAD_DIR` | `/app/uploads` | Inside `api` container |
| `DB_PATH` | `/app/data/db.sqlite` | Inside `api` container |
| `VITE_API_URL` | `http://localhost:3000` | Frontend → backend |

## Running the Stack

```bash
# First time only — copy env file
cp .env.example .env

# Start all services
docker compose up

# Backend only
docker compose up api whisper

# View logs
docker compose logs -f api
```

Verify everything is working at `GET http://localhost:3000/health` before uploading audio.

## Testing

- Unit tests live in `backend/src/**/*.spec.ts` alongside the module they test.
- Run tests inside Docker: `docker compose exec api npm run test`
- Run with coverage: `docker compose exec api npm run test:cov`
- External HTTP calls (whisper.cpp, Ollama) must always be mocked in unit tests — never call real services in tests.
- See `docs/11-unit-testing.md` for mocking patterns and example test cases.

## API Documentation (Swagger)

Swagger UI is available at `http://localhost:3000/api/docs` when the backend is running.

All endpoints must have:
- `@ApiOperation({ summary: '...' })` on the controller method
- `@ApiResponse(...)` for every possible HTTP status code
- `@ApiProperty()` on every DTO field

## Documentation Index

See [`README.md`](README.md) for the full list of project documents.

Relevant docs by task:

| Task | Document |
|---|---|
| Understanding the system | `docs/00-project-overview.md`, `docs/01-architecture.md` |
| Setting up from scratch | `docs/13-developer-onboarding.md` |
| Docker / infrastructure | `docs/02-docker-infrastructure.md` |
| Changing the API | `docs/04-api-design.md`, `docs/05-swagger.md` |
| Changing the DB schema | `docs/03-database-schema.md` |
| Transcription logic | `docs/07-transcription-service.md` |
| LLM / prompt logic | `docs/08-analysis-service.md` |
| Frontend components | `docs/09-frontend-architecture.md`, `docs/10-frontend-components.md` |
| Writing tests | `docs/11-unit-testing.md` |
| Building for production | `docs/14-build-deployment.md` |
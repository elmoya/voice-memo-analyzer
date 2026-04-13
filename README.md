# Voice Memo Analyzer

**A fully local, GPU-accelerated app that turns phone voice memos (MP3, AAC / M4A) into searchable transcripts, summaries, and action items — without sending a single byte to the cloud.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](#license)
[![Status](https://img.shields.io/badge/status-in%20development-orange.svg)](#status)
[![NestJS](https://img.shields.io/badge/backend-NestJS-ea2845.svg)](https://nestjs.com/)
[![React](https://img.shields.io/badge/frontend-React%20%2B%20Vite-61dafb.svg)](https://react.dev/)
[![Docker](https://img.shields.io/badge/runtime-Docker-2496ed.svg)](https://www.docker.com/)
[![whisper.cpp](https://img.shields.io/badge/transcription-whisper.cpp-6e40c9.svg)](https://github.com/ggerganov/whisper.cpp)
[![Ollama](https://img.shields.io/badge/LLM-Ollama-000000.svg)](https://ollama.com/)

---

## Why this exists

I record voice memos on my phone constantly — random thoughts, meeting recaps, ideas I don't want to lose. They pile up and I never listen back to them. Cloud transcription services work, but I'd rather not hand over hours of private audio to a third party.

So I built something that does the whole loop **locally**, on my own GPU:

- Drop an `.mp3`, `.aac`, or `.m4a` file in — the formats phones actually record in.
- Get back a full transcript, a short summary, and a list of action items.
- Search across everything you've ever recorded.

No API keys. No accounts. No data leaving the machine.

## Features

- **Drag-and-drop upload** for `.mp3`, `.aac`, and `.m4a` voice memos (single files or entire folders). Non-MP3 uploads are converted server-side via ffmpeg.
- **Live progress tracking** — watch the pipeline move through upload → transcription → analysis.
- **Local transcription** with `whisper.cpp` running on CUDA (model: `large-v3`).
- **Local LLM analysis** via Ollama — extracts a summary and structured action items.
- **Searchable recording history** backed by SQLite.
- **Fully containerized** — one `docker compose up` and you're running.
- **Swagger-documented REST API** at `/api/docs`.

## Architecture

```
┌──────────────┐      ┌──────────────┐      ┌────────────────────────┐
│   Frontend   │◄────►│   Backend    │◄────►│  whisper.cpp (Docker)  │
│  React + TS  │ HTTP │   NestJS     │ HTTP │  GPU-accelerated       │
│    :5173     │      │    :3000     │      │  :8080                 │
└──────────────┘      └──────┬───────┘      └────────────────────────┘
                             │
                             │ HTTP via host.docker.internal
                             ▼
                      ┌────────────────┐          ┌──────────────┐
                      │  Ollama (host) │          │   SQLite     │
                      │  Gemma 4 E4B   │          │  (volume)    │
                      │    :11434      │          └──────────────┘
                      └────────────────┘
```

Key design choices:

- **Ollama runs on the host, not in Docker**, so it can share the GPU with `whisper.cpp` without container-level VRAM contention.
- **Gemma 4 E4B (Q4 quantized)** was picked over Llama 3.1 for its smaller VRAM footprint (~3–4 GB) and built-in reasoning — leaving room for whisper's `large-v3` on the same card.
- **SQLite + TypeORM** keeps persistence dead simple. The DB file is a Docker volume; back it up by copying one file.

## Tech Stack

| Layer | Tech |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, React Query |
| Backend | NestJS, TypeScript, TypeORM, Swagger |
| Transcription | whisper.cpp (`large-v3`), CUDA |
| LLM | Ollama + Gemma 4 E4B (`gemma4:e4b-it-q4_K_M`) |
| Storage | SQLite |
| Orchestration | Docker Compose |

## Quick Start

**Prerequisites**

- Docker with NVIDIA GPU support (`nvidia-container-toolkit`)
- [Ollama](https://ollama.com/) installed on the host
- The Gemma model pulled locally:
  ```bash
  ollama pull gemma4:e4b-it-q4_K_M
  ```

**Run it**

```bash
# 1. Clone
git clone <this-repo>
cd voice-memo-analyzer

# 2. Configure
cp .env.example .env

# 3. Launch
docker compose up
```

Then open:

- Frontend → http://localhost:5173
- Swagger API docs → http://localhost:3000/api/docs
- Health check → http://localhost:3000/health

See [docs/13-developer-onboarding.md](docs/13-developer-onboarding.md) for a full walkthrough, including GPU troubleshooting.

## Status

This project is **in active development**. The architecture is locked in, documentation is being written, and services are being implemented module by module. Expect rough edges — but the goal, and the design, are stable.

If you're reading this on GitHub: star the repo if you find the idea interesting, and feel free to open issues with questions or suggestions.

---

## Documentation

Full design docs live under [`docs/`](docs/). They capture the *why* behind each decision, not just the *what*.

| # | Document | What's in it |
|---|---|---|
| 00 | [Project Overview](docs/00-project-overview.md) | What this app does and who it's for |
| 01 | [Architecture & Stack Decision](docs/01-architecture.md) | Why NestJS, why Gemma 4, why Ollama-on-host |
| 02 | [Docker & Infrastructure](docs/02-docker-infrastructure.md) | `docker-compose.yml` walkthrough + GPU passthrough |
| 03 | [Database Schema](docs/03-database-schema.md) | The `recordings` table, column by column |
| 04 | [API Design](docs/04-api-design.md) | Full REST reference with example `curl`s |
| 05 | [Swagger Guide](docs/05-swagger.md) | How the OpenAPI spec is wired up |
| 06 | [Backend Modules](docs/06-backend-modules.md) | Every NestJS module explained |
| 07 | [Transcription Service](docs/07-transcription-service.md) | How audio reaches `whisper.cpp` |
| 08 | [Analysis Service](docs/08-analysis-service.md) | Prompt engineering + JSON parsing for Gemma 4 |
| 09 | [Frontend Architecture](docs/09-frontend-architecture.md) | Vite + React Query setup |
| 10 | [Frontend Components](docs/10-frontend-components.md) | Props and responsibilities for every component |
| 11 | [Unit Testing Strategy](docs/11-unit-testing.md) | Jest, mocking, and the critical test cases |
| 12 | [Environment Variables](docs/12-env-variables.md) | Every `.env` key, explained |
| 13 | [Developer Onboarding](docs/13-developer-onboarding.md) | Zero-to-running in 10 minutes |
| 14 | [Build & Deployment](docs/14-build-deployment.md) | Production Dockerfiles and model updates |

## License

[MIT](LICENSE) © 2026 do whatever you want with it, just keep the copyright notice.

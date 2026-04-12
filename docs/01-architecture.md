# 01 · Architecture & Stack Decision

This document records the final technology choices for Voice Memo Analyzer and the reasoning behind each one. Decisions here are binding for all downstream docs. If you disagree with one, fix it here first, then propagate.

## Stack at a glance

| Layer | Choice | Notes |
|---|---|---|
| Backend | NestJS (TypeScript) | REST API, DI, Swagger out of the box |
| Frontend | React + Vite + TypeScript | SPA, HMR dev server, Tailwind for styling |
| Transcription | whisper.cpp HTTP server | Dockerized, `large-v3`, GPU passthrough |
| LLM | Ollama on the host | `gemma4:e4b-it-q4_K_M` default |
| Database | SQLite via TypeORM | Docker volume, local file |
| Dev runtime | `docker compose` | Every service except Ollama |

## Backend: NestJS

Chosen for:

- First-class TypeScript support (matches the frontend language)
- Built-in dependency injection makes mocking whisper and Ollama in tests trivial ([`11-unit-testing.md`](11-unit-testing.md))
- `@nestjs/swagger` generates OpenAPI docs from decorators — no hand-maintained JSON ([`05-swagger.md`](05-swagger.md))
- Module system maps cleanly onto our domain: `audio`, `transcription`, `analysis`, `recordings`, `health`

Rejected alternatives:

- **Express/Fastify directly** — too much boilerplate for the amount of structure we want (controllers, DTOs, validation pipes, Swagger).
- **FastAPI (Python)** — would split the repo between two languages and add a second container without meaningful benefit.

## Frontend: React + Vite + TypeScript

Chosen for:

- Vite's HMR dev server is fast enough to iterate against the backend comfortably.
- React Query for server state — no global Redux-style store needed for a five-endpoint app.
- Tailwind for styling — avoids per-component CSS file maintenance.
- TypeScript on both ends means DTO shapes can be copied (not yet auto-generated) from the backend.

Rejected alternatives:

- **Next.js** — SSR and route-based APIs are overkill for a single-user local app.
- **Vanilla HTML + JS** — wouldn't scale to the component set we need.

## Transcription: whisper.cpp

Chosen for:

- Fully local, GPU-accelerated, no cloud dependency.
- Ships as a ready-to-run HTTP server image with CUDA support.
- `large-v3` is accurate enough for phone voice memos without fine-tuning.

Rejected alternatives:

- **OpenAI Whisper API** — violates the "fully local" principle from [`00-project-overview.md`](00-project-overview.md).
- **Python `whisper` package** — slower and worse GPU utilization than whisper.cpp's CUDA build.

## LLM: Ollama + Gemma 4

Ollama is the local LLM runtime. The default model is `gemma4:e4b-it-q4_K_M`.

**Model decision — Gemma 4 E4B (Q4_K_M) over Llama 3.1 8B:**

| Criterion | Gemma 4 E4B Q4_K_M | Llama 3.1 8B |
|---|---|---|
| VRAM footprint | ~3–4 GB | ~6 GB |
| Reasoning | Built-in | Prompt-only |
| Architecture | Newer | Older |
| Summarization quality | Comparable | Comparable |

Gemma 4 wins on VRAM (leaves headroom for whisper.cpp on the same GPU) and on native reasoning support. It may emit reasoning blocks which the `AnalysisService` must strip before parsing JSON — the exact tag format is *still provisional*, see the caveat in [`08-analysis-service.md`](08-analysis-service.md).

## Database: SQLite via TypeORM

Chosen for:

- No server process — just a file in a Docker volume.
- TypeORM gives us the same decorator-based entity style as the rest of the NestJS code.
- `LIKE '%q%'` on `transcript` + `summary` is good enough for single-user search. Upgrade to FTS5 only if search gets visibly slow.

Rejected alternatives:

- **Postgres** — overkill; adds a container and a network hop for no user-visible benefit.
- **Filesystem + JSON** — fine for persistence, bad for search and querying.

## Architecture diagram

```
┌──────────────────────────────┐
│  Browser (user's machine)    │
│  ┌────────────────────────┐  │
│  │ React + Vite (:5173)   │  │
│  └────────┬───────────────┘  │
└───────────┼──────────────────┘
            │ HTTP
            ▼
┌──────────────────────────────┐
│  Docker network              │
│  ┌────────────────────────┐  │
│  │ NestJS API (:3000)     │  │
│  │   audio                │  │
│  │   transcription ─────┐ │  │
│  │   analysis ──────────┼─┼──┐
│  │   recordings         │ │  │
│  │   health             │ │  │
│  └──────┬───────────────┘ │  │
│         │ TypeORM         │  │
│         ▼                 │  │
│  ┌────────────────┐       │  │
│  │ SQLite (vol.)  │       │  │
│  └────────────────┘       │  │
│                           │  │
│  ┌────────────────────┐   │  │
│  │ whisper.cpp :8080  │◀──┘  │
│  │ (GPU passthrough)  │      │
│  └────────────────────┘      │
└──────────────┬───────────────┘
               │ host.docker.internal
               ▼
┌──────────────────────────────┐
│  Host machine                │
│  ┌────────────────────────┐  │
│  │ Ollama (:11434)        │◀─┘
│  │ gemma4:e4b-it-q4_K_M   │
│  └────────────────────────┘  │
└──────────────────────────────┘
```

## Why Ollama runs on the host, not in Docker

Every other service in the stack is containerized. Ollama is the exception:

1. **Model storage.** Users typically already have Ollama installed with models in `~/.ollama/models`. Mounting those into a container works but is platform-specific and fragile.
2. **GPU scheduling.** whisper.cpp already owns `--gpus all`. A second GPU-hungry container fighting for the same device adds complexity with no benefit.
3. **User control.** Users can `ollama pull`, `ollama list`, and `ollama run` directly on the host — matching how most local LLM workflows already work.
4. **Repo rule.** [`CLAUDE.md`](../CLAUDE.md) forbids running `ollama` commands from inside the repo. Containerizing Ollama would imply we manage it, which we explicitly don't.

The trade-off: the backend has to reach out of Docker to the host via `host.docker.internal`. All three major Docker runtimes support it — details in [`02-docker-infrastructure.md`](02-docker-infrastructure.md).

## Future directions (not v1)

Per [`00-project-overview.md`](00-project-overview.md), v1 is scoped to a single user on a single machine, but the decisions here should not foreclose multi-user. Specifically:

- [`03-database-schema.md`](03-database-schema.md) leaves room for a nullable `owner_id` column to be added later.
- [`04-api-design.md`](04-api-design.md) uses flat paths (`/recordings`, not `/me/recordings`) so adding auth later doesn't require re-routing.

---

**Status:** `draft`

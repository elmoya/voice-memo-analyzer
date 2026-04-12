# Voice Memo Analyzer — Documentation Index

## Table of Contents

1. [Project Overview](#) `docs/00-project-overview.md`
2. [Architecture & Stack Decision](#) `docs/01-architecture.md`
3. [Docker & Infrastructure Setup](#) `docs/02-docker-infrastructure.md`
4. [Database Schema](#) `docs/03-database-schema.md`
5. [API Design & Endpoint Reference](#) `docs/04-api-design.md`
6. [Swagger & API Documentation Guide](#) `docs/05-swagger.md`
7. [Backend Module Breakdown](#) `docs/06-backend-modules.md`
8. [Transcription Service (whisper.cpp)](#) `docs/07-transcription-service.md`
9. [Analysis Service (Ollama)](#) `docs/08-analysis-service.md`
10. [Frontend Architecture (React TypeScript)](#) `docs/09-frontend-architecture.md`
11. [Frontend Component Guide](#) `docs/10-frontend-components.md`
12. [Unit Testing Strategy](#) `docs/11-unit-testing.md`
13. [Environment Variables Reference](#) `docs/12-env-variables.md`
14. [Developer Onboarding Guide](#) `docs/13-developer-onboarding.md`
15. [Build & Deployment Guide](#) `docs/14-build-deployment.md`

---

## Document Summaries

### 00 · Project Overview
High-level description of the project — what it does, why it was built, and who it's for. Covers the core use case (uploading phone `.mp3` voice memos for local AI transcription, summarization, and action item extraction) and the guiding principles (fully local, privacy-first, GPU-accelerated).

**Status:** `draft`

---

### 01 · Architecture & Stack Decision
Documents the final technology choices and the reasoning behind them. Covers NestJS for the backend, React TypeScript + Vite for the frontend, whisper.cpp as a local HTTP transcription server, Ollama for local LLM inference, and SQLite for persistence. Documents the LLM model decision: `gemma4:e4b-it-q4_K_M` was chosen over `llama3.1` for its newer architecture, lower VRAM footprint (~3–4GB vs ~6GB), and built-in reasoning capability. Includes an architecture diagram showing how all services interact, and notes on why Ollama runs on the host rather than in Docker.

**Status:** `draft`

---

### 02 · Docker & Infrastructure Setup
Full `docker-compose.yml` walkthrough. Covers the four services (`api`, `whisper`, `frontend`, SQLite volume), GPU passthrough configuration for whisper.cpp (`--gpus all`), networking between containers, and how `host.docker.internal` is used to reach Ollama on the host machine. Includes step-by-step instructions to bring the stack up for the first time.

**Status:** `draft`

---

### 03 · Database Schema
TypeORM entity definition for the `recordings` table. Documents every column (`id`, `filename`, `file_path`, `duration_sec`, `transcript`, `summary`, `action_items`, `created_at`), data types, constraints, and indexing strategy. Includes notes on the SQLite volume mount path and how migrations are handled.

**Status:** `draft`

---

### 04 · API Design & Endpoint Reference
Full REST API reference for the NestJS backend. Documents all five endpoints (`GET /health`, `POST /audio/analyze`, `GET /recordings`, `GET /recordings/:id`, `DELETE /recordings/:id`) with request format, query parameters, request body, response shape, and error codes. Includes example `curl` commands for each endpoint.

**Status:** `draft`

---

### 05 · Swagger & API Documentation Guide
Explains how Swagger is configured in NestJS (`@nestjs/swagger`). Documents the decorators used across DTOs and controllers (`@ApiOperation`, `@ApiResponse`, `@ApiConsumes`, `@ApiBody`). Covers how to access the Swagger UI at `GET /api/docs` in development, and how to export the OpenAPI JSON spec for external use.

**Status:** `draft`

---

### 06 · Backend Module Breakdown
Detailed walkthrough of every NestJS module: `AudioModule`, `TranscriptionModule`, `AnalysisModule`, `RecordingModule`, and `HealthModule`. For each module, documents the controller, service, DTOs, and how they wire together. Covers module dependency injection graph and `AppModule` imports order.

**Status:** `draft`

---

### 07 · Transcription Service (whisper.cpp)
Deep dive into the `TranscriptionService`. Covers how the `.mp3` file is sent to `whisper.cpp` via `multipart/form-data` HTTP POST, the expected response shape, timeout handling for longer recordings, and error handling when the whisper server is unreachable. Documents the whisper.cpp Docker image, model selection (`large-v3`), and GPU configuration.

**Status:** `draft`

---

### 08 · Analysis Service (Ollama)
Deep dive into the `AnalysisService`. Covers the prompt engineering strategy for structured JSON output (`summary` + `actionItems`), how the response is parsed and validated, and fallback handling for malformed LLM output. Documents the chosen model (`gemma4:e4b-it-q4_K_M`), why it was selected over `llama3.1` (newer architecture, lower VRAM usage, built-in reasoning), and how to handle Gemma 4's thinking blocks (`<|think|>...<|/think|>`) that must be stripped before JSON parsing. Also covers the `host.docker.internal` connection from inside Docker, and how to swap models via `.env`.

**Status:** `draft`

---

### 09 · Frontend Architecture (React TypeScript)
Overview of the React TypeScript frontend built with Vite. Covers project structure, routing (`/`, `/recordings`, `/recordings/:id`), global state strategy, React Query setup for data fetching and caching, Axios instance configuration pointing to the NestJS API, and Tailwind CSS setup.

**Status:** `draft`

---

### 10 · Frontend Component Guide
Documents every React component: `UploadZone`, `ProgressStepper`, `TranscriptViewer`, `SummaryCard`, `ActionItemsList`, `RecordingList`, and `SearchBar`. For each component, covers props interface, responsibilities, and interaction behavior. Includes notes on the file picker (both drag-and-drop and local folder selection via `<input webkitdirectory>`).

**Status:** `draft`

---

### 11 · Unit Testing Strategy
Documents the testing approach for the NestJS backend using Jest and `@nestjs/testing`. Covers what is tested in each module, how external HTTP calls (whisper.cpp, Ollama) are mocked, how TypeORM repositories are mocked, and how to run the test suite. Includes example test cases for the most critical paths: transcript parsing, JSON analysis parsing, and the full audio orchestration flow.

**Status:** `draft`

---

### 12 · Environment Variables Reference
Complete reference for all `.env` variables used across backend and frontend. Documents variable name, description, default value, and which service uses it. Covers `WHISPER_URL`, `OLLAMA_URL`, `OLLAMA_MODEL` (default: `gemma4:e4b-it-q4_K_M`), `UPLOAD_DIR`, `DB_PATH`, and `VITE_API_URL`. Includes a `.env.example` template.

**Status:** `draft`

---

### 13 · Developer Onboarding Guide
Step-by-step guide for a new developer to get the project running from scratch. Covers prerequisites (Docker, NVIDIA drivers, Ollama installed on host, pulling `gemma4:e4b-it-q4_K_M` on the host via `ollama pull gemma4:e4b-it-q4_K_M`), cloning the repo, copying `.env.example`, running `docker compose up`, verifying the health endpoint, and uploading a test `.mp3`. Includes common troubleshooting steps for GPU passthrough and Ollama connectivity.

**Status:** `draft`

---

### 14 · Build & Deployment Guide
Instructions for building production Docker images and running the stack in production mode. Covers multi-stage Dockerfiles for NestJS and React, environment variable handling in production, SQLite backup strategy, and how to update the whisper.cpp or Ollama model without rebuilding the full stack.

**Status:** `draft`
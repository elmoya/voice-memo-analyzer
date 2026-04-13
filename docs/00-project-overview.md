# 00 · Project Overview

## What is Voice Memo Analyzer?

Voice Memo Analyzer is a fully local desktop application for turning voice memos — the kind recorded on a phone during a walk, a drive, or a quick thought — into searchable, structured notes. It accepts `.mp3`, `.aac`, and `.m4a` uploads (the latter being the default format for iPhone Voice Memos). Drop an audio file in, and the app transcribes it, summarises it, and extracts any action items. Every step runs on the user's own machine; no audio, transcript, or derived text ever leaves the box.

## The problem it solves

Phone voice memos are easy to create but hard to use. They accumulate in folders, rarely get listened to again, and the ideas inside them get lost. The obvious alternative — cloud-based "AI transcription" services — is a non-starter for anything containing personal thoughts, business context, or sensitive material.

The app addresses both sides of the problem at once:

- **Friction of review.** Converts unstructured audio into readable text, plus a short summary and an action-item list you can skim in seconds.
- **Privacy.** Audio, transcript, and LLM inference all stay on the local machine. There is no network egress path in the design.

## Who it's for

- A single user, on their own workstation, with an NVIDIA GPU and [Ollama](https://ollama.com) already installed on the host.
- Someone who regularly records voice memos and wants a frictionless way to revisit them without handing them to a third party.
- Scoped to **one user on one machine for v1**. Logins, accounts, and shared access are out of scope for the initial version — but they are not ruled out as a possible future direction, so design choices in later docs should leave the door open (see the *Guiding principles* section below).

## The core loop

1. The user drops an `.mp3`, `.aac`, or `.m4a` into the web UI (drag-and-drop or file picker — local folder selection is supported via `<input webkitdirectory>`). `.aac` and `.m4a` are converted to `.mp3` server-side via ffmpeg before the pipeline continues.
2. The backend accepts the upload and runs a three-stage pipeline:
   1. **Transcribe** the audio with whisper.cpp running locally on the GPU.
   2. **Analyze** the transcript with a local LLM (Ollama on the host machine) to produce a summary and an action-item list.
   3. **Persist** the full record — filename, duration, transcript, summary, action items, timestamp — to a SQLite database.
3. The user sees live progress in the UI, then the finished record in their recording history.
4. Past recordings are browsable and searchable from the same UI.

That is the entire feature set. Five REST endpoints, three backend services, one user, one machine.

## Guiding principles

These are the constraints every design decision in later docs should be measured against.

- **Fully local.** Nothing leaves the machine. No telemetry, no cloud APIs, no "optional" remote fallback. If a feature cannot be implemented locally, it is out of scope.
- **Privacy-first.** Voice memos are assumed to contain personal, business-confidential, or otherwise sensitive material. That assumption drives the storage, logging, and error-handling choices downstream.
- **GPU-accelerated.** Both whisper.cpp (`large-v3`) and the Ollama LLM are fast enough to be usable *only* because the GPU does the heavy lifting. A CPU-only fallback is not in scope.
- **Single user, single machine — for v1.** The initial version targets one user on one workstation. No authentication, no accounts, no shared access. This keeps the database schema, the API surface, and the threat model simple. Multi-user support is a *possible future direction*, so load-bearing decisions in later docs (schema, API shape, file paths) should avoid choices that would be impossible to reverse if a `user_id` column or login flow were ever added. Do not build multi-user features now — just don't foreclose them.
- **Everything in Docker except Ollama.** Backend, frontend, whisper.cpp, and SQLite all run under `docker compose`. Ollama runs on the host because it manages its own model storage and GPU scheduling, and users typically already have it installed.
- **Docs precede code.** The `docs/` directory is the source of truth for intended behavior. Implementation catches up to the docs, not the other way around.

## What this document is not

This overview is intentionally free of implementation detail. For the technology choices and the reasoning behind them, see [`01-architecture.md`](01-architecture.md). For the Docker stack walkthrough, see [`02-docker-infrastructure.md`](02-docker-infrastructure.md). For the full catalog of design documents, see [`../README.md`](../README.md).

---

**Status:** `draft`

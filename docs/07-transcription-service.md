# 07 · Transcription Service (whisper.cpp)

Deep dive into `TranscriptionService` — the HTTP client that talks to the `whisper` container.

## What it does

`TranscriptionService.transcribe(filePath: string): Promise<TranscriptionResult>` reads a `.mp3` file from disk, sends it to whisper.cpp as `multipart/form-data` using the Node 20 built-in `fetch` API, waits for the response, and returns the transcript plus duration. By the time a file reaches this service it is always `.mp3` — `AudioService` handles any `.aac` / `.m4a` → `.mp3` conversion upstream via ffmpeg.

```ts
export interface TranscriptionResult {
  transcript: string;
  duration_sec: number;
}
```

## whisper.cpp HTTP server contract

The `whisper` container runs the whisper.cpp HTTP server on port `8080`. The backend reaches it at `${WHISPER_URL}` (default `http://whisper:8080` inside Docker — see [`02-docker-infrastructure.md`](02-docker-infrastructure.md)).

**Endpoint:** `POST /inference`
**Content-Type:** `multipart/form-data`
**Fields:**

| Field | Value |
|---|---|
| `file` | The `.mp3` bytes |
| `response_format` | `json` |
| `temperature` | `0` (deterministic) |
| `language` | `auto` (or a fixed language code via env) |

**Success response (200):**
```json
{
  "text": "Full transcript...",
  "duration": 312.4
}
```

The exact response shape depends on the whisper.cpp server version. If it changes, update this doc **before** touching the service.

## Service sketch

```ts
// backend/src/transcription/transcription.service.ts
@Injectable()
export class TranscriptionService {
  private readonly url = process.env.WHISPER_URL ?? 'http://whisper:8080';
  private readonly timeoutMs = Number(process.env.WHISPER_TIMEOUT_MS ?? 15 * 60 * 1000);

  async transcribe(filePath: string): Promise<TranscriptionResult> {
    const buffer = await fs.readFile(filePath);
    const form = new FormData();
    form.append('file', new Blob([buffer]), path.basename(filePath));
    form.append('response_format', 'json');
    form.append('temperature', '0');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await fetch(`${this.url}/inference`, {
        method: 'POST',
        body: form,
        signal: controller.signal,
      });

      if (!res.ok) throw new WhisperServerError(res.status);
      const data: any = await res.json();
      return {
        transcript: (data?.text ?? '').trim(),
        duration_sec: Math.round(data?.duration ?? 0),
      };
    } catch (err: any) {
      if (err instanceof WhisperServerError) throw err;
      if (err.name === 'AbortError') throw new WhisperTimeoutError();
      if (err.cause?.code === 'ECONNREFUSED' || err.cause?.code === 'ENOTFOUND') {
        throw new WhisperUnreachableError();
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
}
```

Uses Node 20 built-in `fetch`, `FormData`, and `Blob` — no external HTTP library needed. The `AbortController` / `setTimeout` pattern is the standard way to apply timeouts to `fetch`.

## Timeouts

Phone voice memos can be 30+ minutes. The client-side timeout is **15 minutes** by default, configurable via `WHISPER_TIMEOUT_MS` (see [`12-env-variables.md`](12-env-variables.md)). Shorter and long recordings get killed mid-transcription; much longer and dead containers tie up backend workers.

Note that GPU-accelerated `large-v3` typically runs at ~3–5x realtime, so a 30-minute recording should finish in 6–10 minutes. The 15-minute timeout is comfortable but not generous.

## Error handling

| Condition | Exception | Maps to HTTP |
|---|---|---|
| `ECONNREFUSED` / `ENOTFOUND` (`err.cause?.code`) | `WhisperUnreachableError` | `503` |
| `AbortError` (fetch timeout via `AbortController`) | `WhisperTimeoutError` | `504` |
| HTTP non-2xx from whisper | `WhisperServerError` | `500` |
| Empty `text` field | return empty string | — (not an error; a silent recording is technically valid — let the analysis stage decide) |

All errors are logged with the filename and a trace id so a user-reported failure can be cross-referenced with container logs. The trace id appears in the error envelope in [`04-api-design.md`](04-api-design.md).

## Model selection

`large-v3` is the default (and only supported v1 model). The model file is baked into the whisper container image or downloaded on first run — exact mechanism depends on the image tag used in [`02-docker-infrastructure.md`](02-docker-infrastructure.md).

**Do not change the model without updating this doc.** Different models have different accuracy/VRAM trade-offs, and the prompt in [`08-analysis-service.md`](08-analysis-service.md) is tuned for `large-v3` output quality.

## GPU assumption

The service assumes the whisper container has GPU access. It does not probe for it — if whisper is running on CPU-only it will still return results, just much slower, and the 15-minute timeout will likely fire on long recordings.

The health endpoint in [`04-api-design.md`](04-api-design.md) surfaces whisper connectivity but not GPU status. Verifying GPU access is a host-level concern — see [`13-developer-onboarding.md`](13-developer-onboarding.md).

## Testing

Unit tests mock `global.fetch` — no real HTTP call to a running whisper container. Cover:

- Happy path (valid response)
- Empty transcript
- `ECONNREFUSED` (`err.cause.code`) → `WhisperUnreachableError`
- `AbortError` (fetch timeout) → `WhisperTimeoutError`
- Non-2xx HTTP from server → `WhisperServerError`

Patterns and examples in [`11-unit-testing.md`](11-unit-testing.md).

---

**Status:** `draft`

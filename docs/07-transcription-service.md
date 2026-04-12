# 07 · Transcription Service (whisper.cpp)

Deep dive into `TranscriptionService` — the HTTP client that talks to the `whisper` container.

## What it does

`TranscriptionService.transcribe(filePath: string): Promise<TranscriptionResult>` reads the `.mp3` from disk, sends it to whisper.cpp as `multipart/form-data`, waits for the response, and returns the transcript plus duration.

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
  private readonly url = process.env.WHISPER_URL!;
  private readonly timeoutMs = Number(process.env.WHISPER_TIMEOUT_MS ?? 15 * 60 * 1000);

  async transcribe(filePath: string): Promise<TranscriptionResult> {
    const form = new FormData();
    form.append('file', createReadStream(filePath));
    form.append('response_format', 'json');
    form.append('temperature', '0');

    try {
      const res = await axios.post(`${this.url}/inference`, form, {
        headers: form.getHeaders(),
        timeout: this.timeoutMs,
        maxBodyLength: Infinity,
      });

      return {
        transcript: (res.data.text ?? '').trim(),
        duration_sec: Math.round(res.data.duration ?? 0),
      };
    } catch (err) {
      throw mapWhisperError(err);
    }
  }
}
```

`mapWhisperError` converts axios errors into domain-specific exceptions — see below.

## Timeouts

Phone voice memos can be 30+ minutes. The client-side timeout is **15 minutes** by default, configurable via `WHISPER_TIMEOUT_MS` (see [`12-env-variables.md`](12-env-variables.md)). Shorter and long recordings get killed mid-transcription; much longer and dead containers tie up backend workers.

Note that GPU-accelerated `large-v3` typically runs at ~3–5x realtime, so a 30-minute recording should finish in 6–10 minutes. The 15-minute timeout is comfortable but not generous.

## Error handling

| Condition | Exception | Maps to HTTP |
|---|---|---|
| `ECONNREFUSED` (container down) | `WhisperUnreachableError` | `503` |
| `ECONNABORTED` (axios timeout) | `WhisperTimeoutError` | `504` |
| HTTP 4xx from whisper | `WhisperBadRequestError` | `500` (client request was fine; the server rejected it) |
| HTTP 5xx from whisper | `WhisperServerError` | `502` |
| Empty `text` field | return empty string | — (not an error; a silent recording is technically valid — let the analysis stage decide) |

All errors are logged with the filename and a trace id so a user-reported failure can be cross-referenced with container logs. The trace id appears in the error envelope in [`04-api-design.md`](04-api-design.md).

## Model selection

`large-v3` is the default (and only supported v1 model). The model file is baked into the whisper container image or downloaded on first run — exact mechanism depends on the image tag used in [`02-docker-infrastructure.md`](02-docker-infrastructure.md).

**Do not change the model without updating this doc.** Different models have different accuracy/VRAM trade-offs, and the prompt in [`08-analysis-service.md`](08-analysis-service.md) is tuned for `large-v3` output quality.

## GPU assumption

The service assumes the whisper container has GPU access. It does not probe for it — if whisper is running on CPU-only it will still return results, just much slower, and the 15-minute timeout will likely fire on long recordings.

The health endpoint in [`04-api-design.md`](04-api-design.md) surfaces whisper connectivity but not GPU status. Verifying GPU access is a host-level concern — see [`13-developer-onboarding.md`](13-developer-onboarding.md).

## Testing

Unit tests mock `axios.post` — no real HTTP call to a running whisper container. Cover:

- Happy path (valid response)
- Empty transcript
- `ECONNREFUSED` → `WhisperUnreachableError`
- `ECONNABORTED` → `WhisperTimeoutError`
- HTTP 500 from server → `WhisperServerError`

Patterns and examples in [`11-unit-testing.md`](11-unit-testing.md).

---

**Status:** `draft`

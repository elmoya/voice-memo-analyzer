# 04 · API Design & Endpoint Reference

Full REST API for the NestJS backend. Every endpoint is documented via Swagger decorators and appears in `/api/docs` at runtime — see [`05-swagger.md`](05-swagger.md).

Base URL in development: `http://localhost:3000`.

## Endpoint summary

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/health` | Connectivity + dependency check |
| `POST` | `/audio/analyze` | Upload `.mp3` / `.aac` / `.m4a`, run the full pipeline |
| `GET` | `/recordings` | List recordings, optional search |
| `GET` | `/recordings/:id` | Fetch one recording |
| `DELETE` | `/recordings/:id` | Delete a recording (row + audio file) |

Five endpoints. That is the entire API surface for v1.

## `GET /health`

Checks that the backend can reach whisper.cpp, Ollama, and the database.

**Response 200:**
```json
{
  "status": "ok",
  "whisper": "up",
  "ollama": "up",
  "database": "up",
  "ollama_model": "gemma4:e4b-it-q4_K_M"
}
```

Any dependency returning `"down"` produces HTTP `503` with the same shape and a populated `errors` array listing what failed.

```bash
curl http://localhost:3000/health
```

## `POST /audio/analyze`

Accepts a single audio file via `multipart/form-data` and runs the full pipeline synchronously from the client's point of view — the HTTP request stays open until analysis completes. Long recordings can take several minutes; timeout handling lives on the client ([`09-frontend-architecture.md`](09-frontend-architecture.md)).

Accepted formats: `.mp3`, `.aac` (raw AAC stream), and `.m4a` (AAC in an MP4 container — the default for iPhone Voice Memos). Non-MP3 uploads are converted to MP3 via ffmpeg before transcription.

**Request:**
- `Content-Type: multipart/form-data`
- Field `file` — the audio bytes (`.mp3`, `.aac`, or `.m4a`)

**Response 201:**
```json
{
  "id": 42,
  "filename": "2026-04-12-walk.mp3",
  "duration_sec": 312,
  "transcript": "...",
  "summary": "...",
  "action_items": ["Email Ben about Q2", "Buy new hard drive"],
  "status": "complete",
  "error_message": null,
  "created_at": "2026-04-12T14:22:01.000Z"
}
```

**Error responses:**

| Status | Meaning |
|---|---|
| `400` | Unsupported file type (not `.mp3` / `.aac` / `.m4a`), file too large, or missing `file` field |
| `503` | whisper.cpp or Ollama unreachable |
| `504` | whisper.cpp or Ollama timed out (transcript or analysis exceeded its budget) |
| `500` | Pipeline failure — malformed LLM response, DB write failure, etc. |

```bash
curl -F "file=@memo.mp3" http://localhost:3000/audio/analyze
```

## `GET /recordings`

Lists recordings, newest first. Supports optional search.

**Query parameters:**

| Param | Type | Default | Notes |
|---|---|---|---|
| `search` | string | — | Matches `transcript` and `summary` via `LIKE '%search%'` |
| `limit` | int | `50` | Max `200` |
| `offset` | int | `0` | Pagination offset |

**Response 200:**
```json
{
  "items": [ /* Recording objects, same shape as POST /audio/analyze response */ ],
  "total": 128,
  "limit": 50,
  "offset": 0
}
```

```bash
curl "http://localhost:3000/recordings?search=hard+drive&limit=10"
```

## `GET /recordings/:id`

Fetch a single recording by id.

**Response 200:** a `Recording` object (same shape as the `POST /audio/analyze` response).
**Response 404:** `{"error": "Not found"}`

```bash
curl http://localhost:3000/recordings/42
```

## `DELETE /recordings/:id`

Deletes the recording row **and** the underlying audio file (always stored as `.mp3` post-conversion) in the `uploads` volume. Destructive — there is no soft-delete in v1.

**Response 204:** empty body.
**Response 404:** `{"error": "Not found"}`

```bash
curl -X DELETE http://localhost:3000/recordings/42
```

## DTOs and validation

Request bodies (where applicable) are validated with `class-validator` pipes at the controller boundary:

```ts
// backend/src/recordings/dto/list-recordings-query.dto.ts
export class ListRecordingsQueryDto {
  @IsOptional() @IsString() @MaxLength(200)
  search?: string;

  @IsOptional() @IsInt() @Min(1) @Max(200) @Type(() => Number)
  limit?: number;

  @IsOptional() @IsInt() @Min(0) @Type(() => Number)
  offset?: number;
}
```

Response shapes come directly from the `Recording` entity — see [`03-database-schema.md`](03-database-schema.md). All DTO fields carry `@ApiProperty()` decorators so they appear in the generated OpenAPI spec — see [`05-swagger.md`](05-swagger.md).

## Versioning

v1 is unversioned (no `/v1/` prefix). When breaking changes happen, introduce `/v2/` alongside the existing paths rather than mutating them. The frontend's Axios instance can then route specific endpoints to the new prefix as they migrate.

## Multi-user readiness

Paths are deliberately flat — `/recordings`, not `/me/recordings`. When multi-user lands:

- `/recordings` keeps its meaning ("my recordings, scoped by the authenticated user"), so no frontend URL needs to change.
- Admin-scoped listings go under a separate prefix (`/admin/recordings` or similar) or a query parameter.
- Auth middleware is added at the controller level; the service signatures grow an `ownerId` parameter; the DB grows an `owner_id` column per [`03-database-schema.md`](03-database-schema.md).

Do not build any of this now.

## Error envelope

All error responses use the same shape:

```json
{
  "statusCode": 503,
  "error": "Service Unavailable",
  "message": "Ollama is unreachable at http://host.docker.internal:11434",
  "trace_id": "9f2e4d..."
}
```

`trace_id` correlates with backend log lines so a user-reported failure can be diagnosed from `docker compose logs api`.

---

**Status:** `draft`

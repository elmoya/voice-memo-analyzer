# 06 · Backend Module Breakdown

Layout of every NestJS module, how they wire together, and where each one lives on disk. Cross-reference with [`04-api-design.md`](04-api-design.md) for endpoint shapes and [`03-database-schema.md`](03-database-schema.md) for the entity.

## Module map

```
AppModule
├── HealthModule        → GET /health
├── RecordingModule     → GET /recordings, GET/DELETE /recordings/:id
├── AudioModule         → POST /audio/analyze
│     depends on → TranscriptionModule
│     depends on → AnalysisModule
│     depends on → RecordingModule (to persist results)
├── TranscriptionModule → internal: whisper.cpp HTTP client
└── AnalysisModule      → internal: Ollama HTTP client + prompt logic
```

Five feature modules. `AudioModule` sits at the top of the request-handling dependency graph; the other four are leaves or near-leaves.

## AppModule

`backend/src/app.module.ts` — imports every feature module, sets up TypeORM for SQLite, and configures the `ConfigModule` for env vars.

```ts
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot({
      type: 'sqlite',
      database: process.env.DB_PATH,
      entities: [Recording],
      synchronize: process.env.NODE_ENV !== 'production',
    }),
    HealthModule,
    RecordingModule,
    TranscriptionModule,
    AnalysisModule,
    AudioModule,
  ],
})
export class AppModule {}
```

## HealthModule

**Directory:** `backend/src/health/`
**Files:** `health.controller.ts`, `health.service.ts`, `health.module.ts`
**Depends on:** `TranscriptionModule` (to ping whisper), `AnalysisModule` (to ping Ollama)

The service makes a cheap HEAD/GET against whisper and Ollama and checks that the DB connection is open. Returns the shape documented in [`04-api-design.md`](04-api-design.md). Intentionally does **not** gate the backend's startup on dependency health — the backend starts regardless, and the health endpoint surfaces the current state.

## RecordingModule

**Directory:** `backend/src/recordings/`
**Files:** `recording.entity.ts`, `recording.service.ts`, `recording.controller.ts`, `recording.module.ts`, `dto/`
**Exports:** `RecordingService` (so `AudioModule` can call it)

- `RecordingService` — CRUD against the TypeORM repository; owns the search query (`LIKE '%q%'` against `transcript` and `summary`).
- `RecordingController` — exposes `GET /recordings`, `GET /recordings/:id`, `DELETE /recordings/:id`.
- `DTOs` — `RecordingDto`, `ListRecordingsQueryDto`, `RecordingListResponseDto`.

The controller does **not** expose `POST /recordings`. New recordings come in exclusively through `POST /audio/analyze` on `AudioController`, which delegates to `RecordingService` internally.

## TranscriptionModule

**Directory:** `backend/src/transcription/`
**Files:** `transcription.service.ts`, `transcription.module.ts`
**Exports:** `TranscriptionService`

Thin HTTP client that POSTs `multipart/form-data` to `${WHISPER_URL}/inference`. No controller — purely an internal service. Full detail in [`07-transcription-service.md`](07-transcription-service.md).

## AnalysisModule

**Directory:** `backend/src/analysis/`
**Files:** `analysis.service.ts`, `analysis.module.ts`, `prompt.ts`
**Exports:** `AnalysisService`

Thin HTTP client that POSTs to `${OLLAMA_URL}/api/generate` with the prompt template from `prompt.ts`. Parses the LLM's JSON response, strips reasoning blocks, validates. No controller. Full detail in [`08-analysis-service.md`](08-analysis-service.md).

## AudioModule

**Directory:** `backend/src/audio/`
**Files:** `audio.controller.ts`, `audio.service.ts`, `audio.module.ts`, `dto/`
**Depends on:** `TranscriptionService`, `AnalysisService`, `RecordingService`

This is the orchestration module. `AudioService.analyze(file)` does:

1. Validate the file type — accepts `.mp3`, `.aac`, and `.m4a` (checked by extension and MIME type). `.m4a` is AAC audio in an MP4 container — the default format for iPhone Voice Memos.
2. If `.aac` or `.m4a`: write the raw bytes to a temp file with the original extension, convert to `.mp3` via `ffmpeg -q:a 0`, then delete the temp file. Otherwise write the `.mp3` directly to `UPLOAD_DIR`.
3. Create a `Recording` row with `status: 'pending'`.
4. Update `status` → `'transcribing'`, call `TranscriptionService`, write `transcript` and `duration_sec` to the row.
5. Update `status` → `'analyzing'`, call `AnalysisService` with the transcript, write `summary` and `action_items`.
6. Update `status` → `'complete'`, return the full row.
7. On any exception in steps 4–6: update `status` → `'error'`, persist `error_message`, and re-throw as an HTTP exception so the controller returns the right status code.

The controller is a thin wrapper around `audioService.analyze()` with file-upload middleware (`FileInterceptor` from `@nestjs/platform-express`).

```ts
// backend/src/audio/audio.controller.ts
@Controller('audio')
@ApiTags('audio')
export class AudioController {
  constructor(private readonly audioService: AudioService) {}

  @Post('analyze')
  @UseInterceptors(FileInterceptor('file'))
  async analyze(@UploadedFile() file: Express.Multer.File) {
    return this.audioService.analyze(file);
  }
}
```

## Dependency injection graph

```
AudioController
  └── AudioService
        ├── TranscriptionService  (from TranscriptionModule)
        ├── AnalysisService       (from AnalysisModule)
        └── RecordingService      (from RecordingModule)
```

No circular dependencies. `AudioModule` is the top of the dependency graph for the request-handling path. `HealthModule` sits on the side, also importing `TranscriptionService` and `AnalysisService` for its ping checks.

## File layout summary

```
backend/src/
├── app.module.ts
├── main.ts
├── audio/
│   ├── audio.controller.ts
│   ├── audio.service.ts
│   ├── audio.module.ts
│   └── dto/
├── transcription/
│   ├── transcription.service.ts
│   └── transcription.module.ts
├── analysis/
│   ├── analysis.service.ts
│   ├── analysis.module.ts
│   └── prompt.ts
├── recordings/
│   ├── recording.entity.ts
│   ├── recording.service.ts
│   ├── recording.controller.ts
│   ├── recording.module.ts
│   └── dto/
└── health/
    ├── health.controller.ts
    ├── health.service.ts
    └── health.module.ts
```

---

**Status:** `draft`

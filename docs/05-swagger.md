# 05 · Swagger & API Documentation Guide

How `@nestjs/swagger` is configured, which decorators are required on every controller and DTO, and how the OpenAPI spec is exposed and exported.

## Setup

Swagger is wired up in `backend/src/main.ts`:

```ts
// backend/src/main.ts
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const config = new DocumentBuilder()
    .setTitle('Voice Memo Analyzer API')
    .setDescription('Local transcription and analysis of .mp3 / .aac / .m4a voice memos')
    .setVersion('1.0')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  await app.listen(3000);
}
bootstrap();
```

The UI is served at [http://localhost:3000/api/docs](http://localhost:3000/api/docs) when the backend is running.

## Required decorators

These are **non-optional** — enforced by code review, not tooling. Every new endpoint must have all three.

### 1. `@ApiOperation` on every controller method

```ts
@Post('analyze')
@ApiOperation({ summary: 'Upload an audio file (.mp3, .aac, .m4a) and run the full transcription + analysis pipeline' })
async analyze(...) { ... }
```

### 2. `@ApiResponse` for every HTTP status code the method can emit

```ts
@ApiResponse({ status: 201, description: 'Recording analyzed', type: RecordingDto })
@ApiResponse({ status: 400, description: 'Invalid upload (unsupported format, too large, missing field)' })
@ApiResponse({ status: 503, description: 'whisper.cpp or Ollama unreachable' })
@ApiResponse({ status: 504, description: 'whisper.cpp or Ollama timeout' })
@ApiResponse({ status: 500, description: 'Pipeline failure' })
```

Include `type` for the success response so the OpenAPI spec contains a real schema instead of `{}`.

### 3. `@ApiProperty` on every DTO field

```ts
export class RecordingDto {
  @ApiProperty({ example: 42 }) id!: number;
  @ApiProperty({ example: '2026-04-12-walk.mp3' }) filename!: string;
  @ApiProperty({ example: 312, nullable: true }) duration_sec!: number | null;
  @ApiProperty({ example: 'complete' }) status!: RecordingStatus;
  // ...
}
```

Use `example` liberally. The Swagger UI's "Try it out" panel is much more useful when it has realistic sample values.

## File upload documentation

`POST /audio/analyze` uses `multipart/form-data`. That needs an explicit `@ApiConsumes` plus an `@ApiBody` with a binary schema:

```ts
@Post('analyze')
@ApiOperation({ summary: 'Upload an audio file (.mp3, .aac, .m4a) and run the pipeline' })
@ApiConsumes('multipart/form-data')
@ApiBody({
  schema: {
    type: 'object',
    properties: {
      file: { type: 'string', format: 'binary' },
    },
    required: ['file'],
  },
})
@UseInterceptors(FileInterceptor('file'))
async analyze(@UploadedFile() file: Express.Multer.File) { ... }
```

Without the `@ApiBody` schema, Swagger UI renders the upload field as a plain string input instead of a file picker, which breaks "Try it out" for the most interesting endpoint in the app.

## Tags

Group related endpoints with `@ApiTags(...)` at the controller class level:

```ts
@ApiTags('audio')
@Controller('audio')
export class AudioController { ... }
```

Tags used in v1: `audio`, `recordings`, `health`. Keeps Swagger UI navigable as the endpoint count grows.

## Exporting the OpenAPI JSON

For tooling that wants the raw spec (client generators, external consumers):

```bash
curl http://localhost:3000/api/docs-json > openapi.json
```

The `/api/docs-json` endpoint is exposed automatically by `SwaggerModule.setup`. The spec is never committed — it's always generated from the source.

## Rules of thumb

- **If an endpoint doesn't appear in Swagger UI, it's considered broken** until the decorators are added. There is no "internal-only" exception in v1.
- **Never document a status code the method cannot actually return.** A stale `@ApiResponse({ status: 500 })` decorator is worse than no decorator — it implies error handling that doesn't exist.
- **Do not hand-edit the generated OpenAPI JSON.** Update the source decorators. The exported spec is an artifact, not a checked-in file.
- **When the API in [`04-api-design.md`](04-api-design.md) changes, update the decorators in the same commit.** Out-of-date Swagger is worse than no Swagger.

---

**Status:** `draft`

# 11 · Unit Testing Strategy

How the NestJS backend is tested with Jest and `@nestjs/testing`. Frontend testing is out of scope for v1.

## Tooling

- **Jest** — test runner, bundled with NestJS
- **`@nestjs/testing`** — `Test.createTestingModule(...)` for building isolated module graphs
- **`ts-jest`** — TypeScript support

Run inside Docker (per [`../CLAUDE.md`](../CLAUDE.md)):

```bash
docker compose exec api npm run test
docker compose exec api npm run test:cov
```

## What's tested per module

| Module | Focus |
|---|---|
| `AudioModule` | Full orchestration: upload → transcribe → analyze → persist, including error paths at each stage |
| `TranscriptionModule` | Request shape, response parsing, timeout, error mapping |
| `AnalysisModule` | Prompt construction, thinking-block stripping, JSON parsing fallbacks, shape validation |
| `RecordingModule` | CRUD, search query construction, not-found handling |
| `HealthModule` | All-healthy, one-down, all-down scenarios |

## Mocking rules

Two hard rules:

1. **External HTTP calls are always mocked.** No test ever contacts the real whisper container or real Ollama. Use `jest.mock('axios')` or inject a fake HTTP client.
2. **TypeORM repositories are always mocked.** No test hits a real SQLite file. Use a repository mock token with `getRepositoryToken(Recording)`.

Breaking either rule turns unit tests into integration tests, which have their own value but run slowly and flake on network/disk conditions. Integration tests are out of scope for v1.

## Example: `TranscriptionService`

```ts
// backend/src/transcription/transcription.service.spec.ts
jest.mock('axios');

describe('TranscriptionService', () => {
  let service: TranscriptionService;
  const mockPost = axios.post as jest.Mock;

  beforeEach(async () => {
    process.env.WHISPER_URL = 'http://whisper:8080';
    const module = await Test.createTestingModule({
      providers: [TranscriptionService],
    }).compile();
    service = module.get(TranscriptionService);
    mockPost.mockReset();
  });

  it('returns transcript and duration on 200', async () => {
    mockPost.mockResolvedValue({ data: { text: 'hello world', duration: 12.3 } });
    const result = await service.transcribe('/tmp/test.mp3');
    expect(result).toEqual({ transcript: 'hello world', duration_sec: 12 });
  });

  it('throws WhisperUnreachableError on ECONNREFUSED', async () => {
    mockPost.mockRejectedValue({ code: 'ECONNREFUSED' });
    await expect(service.transcribe('/tmp/test.mp3'))
      .rejects.toBeInstanceOf(WhisperUnreachableError);
  });

  it('throws WhisperTimeoutError on ECONNABORTED', async () => {
    mockPost.mockRejectedValue({ code: 'ECONNABORTED' });
    await expect(service.transcribe('/tmp/test.mp3'))
      .rejects.toBeInstanceOf(WhisperTimeoutError);
  });

  it('returns empty string transcript when whisper returns empty text', async () => {
    mockPost.mockResolvedValue({ data: { text: '', duration: 5 } });
    const result = await service.transcribe('/tmp/test.mp3');
    expect(result.transcript).toBe('');
  });
});
```

## Example: `AnalysisService` parsing (pure logic)

The parsing pipeline is pure — test each stage in isolation without any HTTP mocks:

```ts
describe('AnalysisService.stripThinkingBlocks', () => {
  it('removes a single block', () => {
    const input = '<|think|>reasoning here<|/think|>{"summary":"x","actionItems":[]}';
    expect(service.stripThinkingBlocks(input))
      .toBe('{"summary":"x","actionItems":[]}');
  });

  it('removes multiple blocks', () => { /* ... */ });
  it('leaves clean JSON untouched', () => { /* ... */ });
});

describe('AnalysisService.parseJson', () => {
  it('parses plain JSON', () => { /* ... */ });
  it('falls back to first/last brace slice on prose wrapping', () => { /* ... */ });
  it('throws MalformedAnalysisError when no JSON found', () => { /* ... */ });
});

describe('AnalysisService.validate', () => {
  it('rejects object missing summary', () => { /* ... */ });
  it('rejects actionItems that is not an array', () => { /* ... */ });
  it('rejects actionItems with non-string elements', () => { /* ... */ });
  it('accepts valid shape and snake_cases action_items', () => { /* ... */ });
});
```

Because the think-block format is still provisional ([`08-analysis-service.md`](08-analysis-service.md)), once the real format is verified, add a regression test with a captured real-model response as a fixture.

## Example: `RecordingService` with a repository mock

```ts
const mockRepo = {
  find: jest.fn(),
  findOne: jest.fn(),
  save: jest.fn(),
  delete: jest.fn(),
  createQueryBuilder: jest.fn(),
};

const module = await Test.createTestingModule({
  providers: [
    RecordingService,
    { provide: getRepositoryToken(Recording), useValue: mockRepo },
  ],
}).compile();
```

Cover:

- `list` with no `search` → default query.
- `list` with `search` → `LIKE '%search%'` on `transcript` and `summary`.
- `findOne` returns `null` → `NotFoundException`.
- `delete` also removes the file on disk (mock `fs.promises.unlink`).

## Example: `AudioService` orchestration

```ts
describe('AudioService.analyze', () => {
  it('walks the full pipeline on happy path', async () => {
    mockTranscription.transcribe.mockResolvedValue({ transcript: 'hi', duration_sec: 10 });
    mockAnalysis.analyze.mockResolvedValue({ summary: 's', action_items: ['a'] });
    mockRecording.create.mockResolvedValue({ id: 1, status: 'pending' });
    mockRecording.update.mockImplementation(async (_, patch) => ({ id: 1, ...patch }));

    const result = await service.analyze(mockFile);

    expect(result.status).toBe('complete');
    expect(mockRecording.update).toHaveBeenCalledWith(1, expect.objectContaining({ status: 'transcribing' }));
    expect(mockRecording.update).toHaveBeenCalledWith(1, expect.objectContaining({ status: 'analyzing' }));
    expect(mockRecording.update).toHaveBeenCalledWith(1, expect.objectContaining({ status: 'complete' }));
  });

  it('marks the row as error when transcription fails', async () => {
    mockTranscription.transcribe.mockRejectedValue(new WhisperUnreachableError());
    await expect(service.analyze(mockFile)).rejects.toBeInstanceOf(WhisperUnreachableError);
    expect(mockRecording.update).toHaveBeenLastCalledWith(
      expect.any(Number),
      expect.objectContaining({ status: 'error', error_message: expect.any(String) }),
    );
  });

  it('marks the row as error when analysis fails', async () => { /* symmetric */ });
});
```

## Coverage targets

Aim for **≥80% line coverage** on `audio`, `transcription`, `analysis`, and `recordings`. `health` is trivial; don't chase coverage there. Targets are guidelines, not gates — CI is local-only and doesn't enforce them in v1.

## What we don't unit-test in v1

- The NestJS bootstrap in `main.ts`.
- Swagger decorator correctness — manual check via `/api/docs`.
- The file-upload interceptor — covered implicitly through `AudioService` tests with a fake `Express.Multer.File`.
- Anything frontend.

---

**Status:** `draft`

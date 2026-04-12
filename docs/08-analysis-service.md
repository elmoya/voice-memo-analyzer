# 08 · Analysis Service (Ollama)

Deep dive into `AnalysisService` — the HTTP client that talks to Ollama on the host, the prompt it uses, and how it parses the structured JSON response.

## What it does

`AnalysisService.analyze(transcript: string): Promise<AnalysisResult>` sends the transcript to the host's Ollama instance with a prompt asking for a summary plus action items in strict JSON, then parses, validates, and returns the result.

```ts
export interface AnalysisResult {
  summary: string;
  action_items: string[];
}
```

## Ollama endpoint

Ollama exposes an HTTP API on the host machine at `${OLLAMA_URL}` (default `http://host.docker.internal:11434`). The backend uses `POST /api/generate`.

**Request:**
```json
{
  "model": "gemma4:e4b-it-q4_K_M",
  "prompt": "<see below>",
  "format": "json",
  "stream": false,
  "options": { "temperature": 0.2 }
}
```

`"format": "json"` tells Ollama to constrain the output to valid JSON. It does **not** guarantee the shape — only that it parses. Shape validation is our responsibility.

## Prompt

Stored in `backend/src/analysis/prompt.ts`. Sketch:

```
You are analyzing a transcribed voice memo. Produce a strict JSON object with
exactly two fields:

  "summary":     a 2–4 sentence summary of the memo.
  "actionItems": an array of strings, each a concrete action item extracted
                 from the memo. Empty array if none.

Do not include any other fields. Do not wrap the JSON in markdown code fences.
Do not include reasoning or commentary outside the JSON.

Transcript:
"""
<TRANSCRIPT>
"""
```

The prompt is deliberately short. Longer "be helpful, be concise, think carefully" prompts hurt JSON conformance with small quantized models.

## Response parsing pipeline

```ts
async analyze(transcript: string): Promise<AnalysisResult> {
  const raw = await this.callOllama(transcript);     // 1. HTTP call
  const cleaned = this.stripThinkingBlocks(raw);      // 2. strip reasoning blocks
  const parsed = this.parseJson(cleaned);             // 3. JSON.parse with fallback
  return this.validate(parsed);                       // 4. shape validation
}
```

### 1. HTTP call

Node 20 built-in `fetch` with an `AbortController` timeout (10 minutes — local LLM inference can be slow on older GPUs). Connection errors are detected via `err.cause?.code === 'ECONNREFUSED' | 'ENOTFOUND'`; timeout fires as `err.name === 'AbortError'`. Error mapping follows the same pattern as [`07-transcription-service.md`](07-transcription-service.md).

### 2. Strip reasoning blocks

Gemma 4 E4B may emit reasoning blocks *before* the JSON output. The documented delimiter is `<|think|>...<|/think|>`:

```ts
stripThinkingBlocks(raw: string): string {
  return raw.replace(/<\|think\|>[\s\S]*?<\|\/think\|>/g, '').trim();
}
```

> ### ⚠ Provisional — verify before implementing
>
> The `<|think|>...<|/think|>` tag format **has not been verified against actual `gemma4:e4b-it-q4_K_M` output.** It was written into the plan as a best guess.
>
> **Before implementing this service:**
>
> 1. Pull the model on the host: `ollama pull gemma4:e4b-it-q4_K_M`
> 2. Send a sample transcript to `POST http://host.docker.internal:11434/api/generate` with the prompt above.
> 3. Inspect the raw `response` field and confirm what (if any) reasoning-block delimiter the model actually emits.
> 4. If the real format differs from `<|think|>...<|/think|>`, update:
>    - the regex in this doc and in `analysis.service.ts`
>    - the rule in [`CLAUDE.md`](../CLAUDE.md) under "Ollama (LLM Analysis)"
>    - flag the change to the user
>
> The fallback parsing step below catches the common case where the tag format is wrong and the reasoning block shows up as prose around the JSON, but relying on the fallback alone masks the problem and makes tests flaky.

### 3. JSON parse with fallback

```ts
parseJson(cleaned: string): unknown {
  try {
    return JSON.parse(cleaned);
  } catch {
    // Fallback: find the first `{` and last `}` and try again.
    const first = cleaned.indexOf('{');
    const last = cleaned.lastIndexOf('}');
    if (first === -1 || last === -1) {
      throw new MalformedAnalysisError(cleaned);
    }
    return JSON.parse(cleaned.slice(first, last + 1));
  }
}
```

The fallback handles two cases at once: unexpected prose around the JSON, and reasoning blocks in a format the stripper didn't catch.

### 4. Shape validation

```ts
validate(obj: unknown): AnalysisResult {
  if (typeof obj !== 'object' || obj === null) {
    throw new MalformedAnalysisError();
  }
  const { summary, actionItems } = obj as any;
  if (typeof summary !== 'string') {
    throw new MalformedAnalysisError();
  }
  if (!Array.isArray(actionItems) || !actionItems.every((x) => typeof x === 'string')) {
    throw new MalformedAnalysisError();
  }
  return { summary, action_items: actionItems };
}
```

Note the snake_case conversion: the LLM is instructed to produce `actionItems` (natural-looking JSON), but the entity column is `action_items` (snake_case SQL convention). The conversion happens here, once.

## Error handling

| Condition | Exception | HTTP |
|---|---|---|
| `host.docker.internal` unreachable | `OllamaUnreachableError` | `503` |
| Model not pulled on host (Ollama 404) | `OllamaModelMissingError` | `503` with a user-facing message: "Run `ollama pull <model>` on the host." |
| Timeout | `OllamaTimeoutError` | `504` |
| Malformed JSON after all fallbacks | `MalformedAnalysisError` | `500` — raw response logged but not returned to the client |

`OllamaModelMissingError` deserves the specific user-facing message because it's the single most common onboarding failure — see [`13-developer-onboarding.md`](13-developer-onboarding.md).

## Swapping models

```bash
# on the host
ollama pull <new-model>
# in .env
OLLAMA_MODEL=<new-model>
# restart just the api
docker compose restart api
```

No code changes. The backend re-reads `OLLAMA_MODEL` on startup.

**Caveat:** the prompt is tuned for Gemma 4. Other models (especially smaller ones) may have worse JSON conformance, in which case the parsing fallbacks earn their keep. If `MalformedAnalysisError` starts appearing in logs after a model swap, revert or adjust the prompt.

## Testing

Unit tests mock the HTTP call. Cover:

- Happy path (valid JSON response).
- Response with `<|think|>...<|/think|>` block — stripped correctly.
- Response with prose around the JSON — fallback recovers.
- Malformed JSON that no fallback can recover — `MalformedAnalysisError`.
- Ollama connection refused — `OllamaUnreachableError`.
- Ollama returns 404 (model missing) — `OllamaModelMissingError` with the actionable message.
- Shape validation: `actionItems` not an array, items not strings, `summary` missing, etc.

Patterns in [`11-unit-testing.md`](11-unit-testing.md).

---

**Status:** `draft`

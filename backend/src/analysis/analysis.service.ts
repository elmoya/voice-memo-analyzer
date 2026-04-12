import { Injectable } from '@nestjs/common';
import { buildPrompt } from './prompt';

export interface AnalysisResult {
  summary: string;
  action_items: string[];
}

export class OllamaUnreachableError extends Error {
  constructor() {
    super('Ollama is unreachable at ' + (process.env.OLLAMA_URL ?? ''));
  }
}

export class OllamaModelMissingError extends Error {
  constructor(model: string) {
    super(`Model "${model}" not found on host. Run: ollama pull ${model}`);
  }
}

export class OllamaTimeoutError extends Error {
  constructor() {
    super('Ollama timed out');
  }
}

export class MalformedAnalysisError extends Error {
  constructor(raw?: string) {
    super(
      `Failed to parse LLM response as JSON${raw ? ': ' + raw.slice(0, 300) : ''}`,
    );
  }
}

@Injectable()
export class AnalysisService {
  private readonly url =
    process.env.OLLAMA_URL ?? 'http://host.docker.internal:11434';
  private readonly model =
    process.env.OLLAMA_MODEL ?? 'gemma4:e4b-it-q4_K_M';
  private readonly timeoutMs = Number(
    process.env.OLLAMA_TIMEOUT_MS ?? 10 * 60 * 1000,
  );

  async analyze(transcript: string): Promise<AnalysisResult> {
    const raw = await this.callOllama(transcript);
    const cleaned = this.stripThinkingBlocks(raw);
    const parsed = this.parseJson(cleaned);
    return this.validate(parsed);
  }

  private async callOllama(transcript: string): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await fetch(`${this.url}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          prompt: buildPrompt(transcript),
          format: 'json',
          stream: false,
          options: { temperature: 0.2 },
        }),
        signal: controller.signal,
      });

      if (res.status === 404) throw new OllamaModelMissingError(this.model);
      if (!res.ok) throw new Error(`Ollama returned HTTP ${res.status}`);

      const data: any = await res.json();
      return data?.response ?? '';
    } catch (err: any) {
      if (
        err instanceof OllamaModelMissingError ||
        err instanceof OllamaUnreachableError ||
        err instanceof OllamaTimeoutError
      ) {
        throw err;
      }
      if (err.name === 'AbortError') throw new OllamaTimeoutError();
      if (
        err.cause?.code === 'ECONNREFUSED' ||
        err.cause?.code === 'ENOTFOUND'
      ) {
        throw new OllamaUnreachableError();
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  // NOTE: tag format is provisional — verify against real model output before shipping.
  // See docs/08-analysis-service.md for details.
  stripThinkingBlocks(raw: string): string {
    return raw.replace(/<\|think\|>[\s\S]*?<\|\/think\|>/g, '').trim();
  }

  parseJson(cleaned: string): unknown {
    try {
      return JSON.parse(cleaned);
    } catch {
      const first = cleaned.indexOf('{');
      const last = cleaned.lastIndexOf('}');
      if (first === -1 || last === -1) throw new MalformedAnalysisError(cleaned);
      try {
        return JSON.parse(cleaned.slice(first, last + 1));
      } catch {
        throw new MalformedAnalysisError(cleaned);
      }
    }
  }

  validate(obj: unknown): AnalysisResult {
    if (typeof obj !== 'object' || obj === null)
      throw new MalformedAnalysisError();
    const { summary, actionItems } = obj as Record<string, unknown>;
    if (typeof summary !== 'string') throw new MalformedAnalysisError();
    if (
      !Array.isArray(actionItems) ||
      !actionItems.every((x) => typeof x === 'string')
    )
      throw new MalformedAnalysisError();
    return { summary, action_items: actionItems };
  }

  async isReachable(): Promise<boolean> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      await fetch(`${this.url}/api/tags`, { signal: controller.signal });
      return true;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  getModel(): string {
    return this.model;
  }
}

import { Injectable } from '@nestjs/common';
import * as fs from 'fs/promises';
import * as path from 'path';

export interface TranscriptionResult {
  transcript: string;
  duration_sec: number;
}

export class WhisperUnreachableError extends Error {
  constructor() {
    super('whisper.cpp is unreachable');
  }
}

export class WhisperTimeoutError extends Error {
  constructor() {
    super('whisper.cpp timed out');
  }
}

export class WhisperServerError extends Error {
  constructor(status: number) {
    super(`whisper.cpp returned HTTP ${status}`);
  }
}

@Injectable()
export class TranscriptionService {
  private readonly url = process.env.WHISPER_URL ?? 'http://whisper:8080';
  private readonly timeoutMs = Number(
    process.env.WHISPER_TIMEOUT_MS ?? 15 * 60 * 1000,
  );

  async transcribe(filePath: string): Promise<TranscriptionResult> {
    const buffer = await fs.readFile(filePath);
    const blob = new Blob([buffer]);
    const form = new FormData();
    form.append('file', blob, path.basename(filePath));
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
      if (
        err.cause?.code === 'ECONNREFUSED' ||
        err.cause?.code === 'ENOTFOUND'
      ) {
        throw new WhisperUnreachableError();
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  async isReachable(): Promise<boolean> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      await fetch(this.url, { signal: controller.signal });
      return true;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }
}

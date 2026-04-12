import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { TranscriptionService } from '../transcription/transcription.service';
import { AnalysisService } from '../analysis/analysis.service';

@Injectable()
export class HealthService {
  constructor(
    private readonly transcriptionService: TranscriptionService,
    private readonly analysisService: AnalysisService,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  async check() {
    const [whisper, ollama, database] = await Promise.all([
      this.transcriptionService.isReachable(),
      this.analysisService.isReachable(),
      this.checkDatabase(),
    ]);

    return {
      status: whisper && ollama && database ? 'ok' : 'degraded',
      whisper: whisper ? 'up' : 'down',
      ollama: ollama ? 'up' : 'down',
      database: database ? 'up' : 'down',
      ollama_model: this.analysisService.getModel(),
    };
  }

  private async checkDatabase(): Promise<boolean> {
    try {
      await this.dataSource.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }
}

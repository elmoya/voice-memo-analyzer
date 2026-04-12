import { Module } from '@nestjs/common';
import { HealthService } from './health.service';
import { HealthController } from './health.controller';
import { TranscriptionModule } from '../transcription/transcription.module';
import { AnalysisModule } from '../analysis/analysis.module';

@Module({
  imports: [TranscriptionModule, AnalysisModule],
  providers: [HealthService],
  controllers: [HealthController],
})
export class HealthModule {}

import { Module } from '@nestjs/common';
import { AudioService } from './audio.service';
import { AudioController } from './audio.controller';
import { TranscriptionModule } from '../transcription/transcription.module';
import { AnalysisModule } from '../analysis/analysis.module';
import { RecordingModule } from '../recordings/recording.module';

@Module({
  imports: [TranscriptionModule, AnalysisModule, RecordingModule],
  providers: [AudioService],
  controllers: [AudioController],
})
export class AudioModule {}

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Recording } from './recordings/recording.entity';
import { HealthModule } from './health/health.module';
import { RecordingModule } from './recordings/recording.module';
import { TranscriptionModule } from './transcription/transcription.module';
import { AnalysisModule } from './analysis/analysis.module';
import { AudioModule } from './audio/audio.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot({
      type: 'better-sqlite3',
      database: process.env.DB_PATH ?? '/app/data/db.sqlite',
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

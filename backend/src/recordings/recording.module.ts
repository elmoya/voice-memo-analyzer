import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Recording } from './recording.entity';
import { RecordingService } from './recording.service';
import { RecordingController } from './recording.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Recording])],
  providers: [RecordingService],
  controllers: [RecordingController],
  exports: [RecordingService],
})
export class RecordingModule {}

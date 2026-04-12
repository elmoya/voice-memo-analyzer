import { ApiProperty } from '@nestjs/swagger';
import { RecordingStatus } from '../recording.entity';

export class RecordingDto {
  @ApiProperty({ example: 42 })
  id: number;

  @ApiProperty({ example: '2026-04-12-walk.mp3' })
  filename: string;

  @ApiProperty({ example: 312, nullable: true })
  duration_sec: number | null;

  @ApiProperty({ nullable: true })
  transcript: string | null;

  @ApiProperty({ nullable: true })
  summary: string | null;

  @ApiProperty({ example: ['Email Ben', 'Buy hard drive'], nullable: true })
  action_items: string[] | null;

  @ApiProperty({ example: 'complete' })
  status: RecordingStatus;

  @ApiProperty({ nullable: true })
  error_message: string | null;

  @ApiProperty({ example: '2026-04-12T14:22:01.000Z' })
  created_at: Date;
}

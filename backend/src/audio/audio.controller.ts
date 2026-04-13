import { Controller, Post, UseInterceptors, UploadedFile } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import {
  ApiTags,
  ApiOperation,
  ApiConsumes,
  ApiBody,
  ApiResponse,
} from '@nestjs/swagger';
import { AudioService } from './audio.service';
import { RecordingDto } from '../recordings/dto/recording.dto';

@ApiTags('audio')
@Controller('audio')
export class AudioController {
  constructor(private readonly audioService: AudioService) {}

  @Post('analyze')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  @ApiOperation({
    summary: 'Upload an audio file (.mp3, .aac, .m4a) and run the full transcription + analysis pipeline',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
      required: ['file'],
    },
  })
  @ApiResponse({ status: 201, description: 'Recording analyzed', type: RecordingDto })
  @ApiResponse({ status: 400, description: 'Unsupported file type (only .mp3, .aac, .m4a) or missing file' })
  @ApiResponse({ status: 503, description: 'whisper.cpp or Ollama unreachable' })
  @ApiResponse({ status: 504, description: 'Timeout' })
  @ApiResponse({ status: 500, description: 'Pipeline failure' })
  analyze(@UploadedFile() file: Express.Multer.File) {
    return this.audioService.analyze(file);
  }
}

import {
  Injectable,
  BadRequestException,
  ServiceUnavailableException,
  InternalServerErrorException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import * as path from 'path';
import * as fs from 'fs/promises';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { v4 as uuidv4 } from 'uuid';

const execFileAsync = promisify(execFile);
import {
  TranscriptionService,
  WhisperUnreachableError,
  WhisperTimeoutError,
} from '../transcription/transcription.service';
import {
  AnalysisService,
  OllamaUnreachableError,
  OllamaModelMissingError,
  OllamaTimeoutError,
  MalformedAnalysisError,
} from '../analysis/analysis.service';
import { RecordingService } from '../recordings/recording.service';

@Injectable()
export class AudioService {
  private readonly uploadDir =
    process.env.UPLOAD_DIR ?? '/app/uploads';

  constructor(
    private readonly transcriptionService: TranscriptionService,
    private readonly analysisService: AnalysisService,
    private readonly recordingService: RecordingService,
  ) {}

  async analyze(file: Express.Multer.File) {
    const name = file.originalname.toLowerCase();
    const isAac = name.endsWith('.aac') || file.mimetype === 'audio/aac' || file.mimetype === 'audio/x-aac';
    const isM4a = name.endsWith('.m4a') || file.mimetype === 'audio/mp4' || file.mimetype === 'audio/x-m4a';
    const isMp3 = name.endsWith('.mp3') || file.mimetype === 'audio/mpeg';

    if (!isAac && !isM4a && !isMp3) {
      throw new BadRequestException('Only .mp3, .aac, and .m4a files are supported');
    }

    await fs.mkdir(this.uploadDir, { recursive: true });
    const id = uuidv4();

    let filePath: string;

    if (isAac || isM4a) {
      const sourceExt = isAac ? 'aac' : 'm4a';
      const sourcePath = path.join(this.uploadDir, `${id}.${sourceExt}`);
      await fs.writeFile(sourcePath, file.buffer);
      filePath = path.join(this.uploadDir, `${id}.mp3`);
      await execFileAsync('ffmpeg', ['-i', sourcePath, '-q:a', '0', filePath]);
      await fs.unlink(sourcePath);
    } else {
      filePath = path.join(this.uploadDir, `${id}.mp3`);
      await fs.writeFile(filePath, file.buffer);
    }

    const recording = await this.recordingService.create({
      filename: file.originalname,
      file_path: filePath,
      status: 'pending',
    });

    try {
      await this.recordingService.update(recording.id, {
        status: 'transcribing',
      });
      const transcriptionResult =
        await this.transcriptionService.transcribe(filePath);

      await this.recordingService.update(recording.id, {
        transcript: transcriptionResult.transcript,
        duration_sec: transcriptionResult.duration_sec,
        status: 'analyzing',
      });

      const analysisResult = await this.analysisService.analyze(
        transcriptionResult.transcript,
      );

      return this.recordingService.update(recording.id, {
        summary: analysisResult.summary,
        action_items: analysisResult.action_items,
        status: 'complete',
      });
    } catch (err) {
      await this.recordingService
        .update(recording.id, {
          status: 'error',
          error_message: err instanceof Error ? err.message : String(err),
        })
        .catch(() => {});

      throw this.mapError(err);
    }
  }

  private mapError(err: unknown): unknown {
    if (err instanceof WhisperUnreachableError || err instanceof OllamaUnreachableError || err instanceof OllamaModelMissingError) {
      return new ServiceUnavailableException(
        (err as Error).message,
      );
    }
    if (err instanceof WhisperTimeoutError || err instanceof OllamaTimeoutError) {
      return new HttpException((err as Error).message, HttpStatus.GATEWAY_TIMEOUT);
    }
    if (err instanceof MalformedAnalysisError) {
      return new InternalServerErrorException((err as Error).message);
    }
    return err;
  }
}

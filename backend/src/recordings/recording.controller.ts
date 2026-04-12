import {
  Controller,
  Get,
  Delete,
  Param,
  Query,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { RecordingService } from './recording.service';
import { RecordingDto } from './dto/recording.dto';
import { ListRecordingsQueryDto } from './dto/list-recordings-query.dto';

@ApiTags('recordings')
@Controller('recordings')
export class RecordingController {
  constructor(private readonly recordingService: RecordingService) {}

  @Get()
  @ApiOperation({ summary: 'List recordings, newest first. Supports search.' })
  @ApiResponse({ status: 200, description: 'List of recordings' })
  list(@Query() query: ListRecordingsQueryDto) {
    return this.recordingService.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Fetch a single recording by id' })
  @ApiResponse({ status: 200, type: RecordingDto })
  @ApiResponse({ status: 404, description: 'Not found' })
  @ApiParam({ name: 'id', type: Number })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.recordingService.findOneOrThrow(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a recording and its audio file' })
  @ApiResponse({ status: 204, description: 'Deleted' })
  @ApiResponse({ status: 404, description: 'Not found' })
  @ApiParam({ name: 'id', type: Number })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.recordingService.remove(id);
  }
}

import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Recording } from './recording.entity';
import { ListRecordingsQueryDto } from './dto/list-recordings-query.dto';
import * as fs from 'fs/promises';

@Injectable()
export class RecordingService {
  constructor(
    @InjectRepository(Recording)
    private readonly repo: Repository<Recording>,
  ) {}

  async create(data: Partial<Recording>): Promise<Recording> {
    const recording = this.repo.create(data);
    return this.repo.save(recording);
  }

  async update(id: number, patch: Partial<Recording>): Promise<Recording> {
    await this.repo.update(id, patch);
    return this.findOneOrThrow(id);
  }

  async list(query: ListRecordingsQueryDto) {
    const { search, limit = 50, offset = 0 } = query;

    const qb = this.repo
      .createQueryBuilder('r')
      .orderBy('r.created_at', 'DESC')
      .skip(offset)
      .take(limit);

    if (search) {
      qb.where('r.transcript LIKE :s OR r.summary LIKE :s', {
        s: `%${search}%`,
      });
    }

    const [items, total] = await qb.getManyAndCount();
    return { items, total, limit, offset };
  }

  async findOneOrThrow(id: number): Promise<Recording> {
    const recording = await this.repo.findOne({ where: { id } });
    if (!recording) throw new NotFoundException(`Recording ${id} not found`);
    return recording;
  }

  async remove(id: number): Promise<void> {
    const recording = await this.findOneOrThrow(id);
    try {
      await fs.unlink(recording.file_path);
    } catch {
      // file may already be gone
    }
    await this.repo.delete(id);
  }
}

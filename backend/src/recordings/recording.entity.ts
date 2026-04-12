import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Index } from 'typeorm';

export type RecordingStatus = 'pending' | 'transcribing' | 'analyzing' | 'complete' | 'error';

const jsonTransformer = {
  to: (value: string[] | null): string | null =>
    value != null ? JSON.stringify(value) : null,
  from: (value: string | null): string[] | null =>
    value != null ? JSON.parse(value) : null,
};

@Entity('recordings')
export class Recording {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  filename: string;

  @Column()
  file_path: string;

  @Column({ type: 'integer', nullable: true })
  duration_sec: number | null;

  @Column({ type: 'text', nullable: true })
  transcript: string | null;

  @Column({ type: 'text', nullable: true })
  summary: string | null;

  @Column({ type: 'text', nullable: true, transformer: jsonTransformer })
  action_items: string[] | null;

  @Column({ default: 'pending' })
  status: RecordingStatus;

  @Column({ type: 'text', nullable: true })
  error_message: string | null;

  @Index()
  @CreateDateColumn()
  created_at: Date;
}

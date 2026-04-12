export type RecordingStatus =
  | 'pending'
  | 'transcribing'
  | 'analyzing'
  | 'complete'
  | 'error';

export interface Recording {
  id: number;
  filename: string;
  duration_sec: number | null;
  transcript: string | null;
  summary: string | null;
  action_items: string[] | null;
  status: RecordingStatus;
  error_message: string | null;
  created_at: string;
}

export interface RecordingListResponse {
  items: Recording[];
  total: number;
  limit: number;
  offset: number;
}

export interface HealthStatus {
  status: 'ok' | 'degraded';
  whisper: 'up' | 'down';
  ollama: 'up' | 'down';
  database: 'up' | 'down';
  ollama_model: string;
}

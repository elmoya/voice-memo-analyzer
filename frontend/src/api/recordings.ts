import { request } from './client';
import { Recording, RecordingListResponse } from '../types/recording';

export const fetchRecordings = async (
  search?: string,
  limit = 50,
  offset = 0,
): Promise<RecordingListResponse> => {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  if (search) params.set('search', search);
  return request<RecordingListResponse>(`/recordings?${params}`);
};

export const fetchRecording = async (id: number): Promise<Recording> => {
  return request<Recording>(`/recordings/${id}`);
};

export const deleteRecording = async (id: number): Promise<void> => {
  return request<void>(`/recordings/${id}`, { method: 'DELETE' });
};

export const analyzeAudio = async (formData: FormData): Promise<Recording> => {
  return request<Recording>('/audio/analyze', {
    method: 'POST',
    body: formData,
    // No Content-Type header — browser sets multipart/form-data with boundary automatically
  });
};

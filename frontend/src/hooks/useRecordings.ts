import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchRecordings,
  fetchRecording,
  deleteRecording,
  analyzeAudio,
} from '../api/recordings';

export function useRecordings(search?: string) {
  return useQuery({
    queryKey: ['recordings', search ?? ''],
    queryFn: () => fetchRecordings(search),
    staleTime: 30_000,
  });
}

export function useRecording(id: number) {
  return useQuery({
    queryKey: ['recordings', id],
    queryFn: () => fetchRecording(id),
  });
}

export function useDeleteRecording() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteRecording,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['recordings'] }),
  });
}

export function useAnalyzeAudio() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: analyzeAudio,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['recordings'] }),
  });
}

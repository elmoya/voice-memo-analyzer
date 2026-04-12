import { request } from './client';
import { HealthStatus } from '../types/recording';

export const fetchHealth = async (): Promise<HealthStatus> => {
  return request<HealthStatus>('/health');
};

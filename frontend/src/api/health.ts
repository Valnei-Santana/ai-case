import { useQuery } from '@tanstack/react-query';
import { apiRequest } from './client';

export interface HealthResponse {
  status: 'ok';
  timestamp: string;
  uptime: number;
}

export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: () => apiRequest<HealthResponse>('/health'),
    refetchInterval: 30_000,
  });
}

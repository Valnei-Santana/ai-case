import { useQuery } from '@tanstack/react-query';
import { apiRequest } from './client';

/** Resposta de GET /api/health (mesmo formato do HealthController da API). */
export interface HealthResponse {
  status: 'ok';
  timestamp: string;
  uptime: number;
}

/** Consulta o health check da API a cada 30 segundos. */
export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: () => apiRequest<HealthResponse>('/health'),
    refetchInterval: 30_000,
  });
}

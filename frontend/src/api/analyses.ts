import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from './client';
import type { Analysis, AnalysisInput, AnalysisPage } from './types';

export interface HistoryFilters {
  plantId?: number;
  page: number;
  limit: number;
}

export function useAnalyses(filters: HistoryFilters) {
  const params = new URLSearchParams({ page: String(filters.page), limit: String(filters.limit) });
  if (filters.plantId) params.set('plantId', String(filters.plantId));

  return useQuery({
    queryKey: ['analyses', filters],
    queryFn: () => apiRequest<AnalysisPage>(`/analyses?${params.toString()}`),
    placeholderData: keepPreviousData,
  });
}

export function useCreateAnalysis() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AnalysisInput) =>
      apiRequest<Analysis>('/analyses', { method: 'POST', body: JSON.stringify(input) }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['analyses'] });
      void queryClient.invalidateQueries({ queryKey: ['plants'] });
    },
  });
}

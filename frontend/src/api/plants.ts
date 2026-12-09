import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from './client';
import type { Plant, PlantInput } from './types';

export function usePlants() {
  return useQuery({
    queryKey: ['plants'],
    queryFn: () => apiRequest<Plant[]>('/plants'),
  });
}

export function usePlant(id: number) {
  return useQuery({
    queryKey: ['plants', id],
    queryFn: () => apiRequest<Plant>(`/plants/${id}`),
    enabled: Number.isInteger(id) && id > 0,
  });
}

export function useSavePlant() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: PlantInput }) =>
      apiRequest<Plant>(id ? `/plants/${id}` : '/plants', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['plants'] }),
  });
}

export function useDeletePlant() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => apiRequest<void>(`/plants/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['plants'] });
      void queryClient.invalidateQueries({ queryKey: ['analyses'] });
    },
  });
}

import type { ClientDto, UpsertClientInput } from '@arweqah-platform/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/api-client';

export const useClients = () => useQuery({ queryKey: ['clients'], queryFn: () => apiClient.get<ClientDto[]>('/clients') });

function useClientMutation<TIn, TOut>(fn: (input: TIn) => Promise<TOut>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => client.invalidateQueries({ queryKey: ['clients'] }) });
}

export const useSaveClient = () => useClientMutation(({ id, ...input }: UpsertClientInput & { id?: string }) => (id ? apiClient.put<ClientDto>(`/clients/${id}`, input) : apiClient.post<ClientDto>('/clients', input)));
export const useDeleteClient = () => useClientMutation((id: string) => apiClient.delete(`/clients/${id}`));

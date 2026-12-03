import type { StageListDto, UpsertStageListInput } from '@arweqah-platform/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/api-client';

export const useStageLists = () => useQuery({ queryKey: ['stage-lists'], queryFn: () => apiClient.get<StageListDto[]>('/stage-lists') });

function useStageMutation<TIn, TOut>(fn: (input: TIn) => Promise<TOut>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => client.invalidateQueries({ queryKey: ['stage-lists'] }) });
}

type SaveInput = UpsertStageListInput & { id?: string };
export const useSaveStageItem = () => useStageMutation(({ id, ...input }: SaveInput) => (id ? apiClient.put<StageListDto>(`/stage-lists/${id}`, input) : apiClient.post<StageListDto>('/stage-lists', input)));
export const useDeleteStageItem = () => useStageMutation((id: string) => apiClient.delete(`/stage-lists/${id}`));

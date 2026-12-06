import type { TargetDetailDto, TargetInput, TargetMeasurementInput, TargetQuantityInput, TargetsDto, TargetUpdateInput, TargetWorkInput, TargetWorkUpdateDto } from '@arweqah-platform/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/api-client';

const root = (projectId: string) => `/projects/${projectId}/targets`;
const params = (query: Record<string, string | undefined>) => {
  const p = new URLSearchParams(Object.entries(query).flatMap(([k, v]) => (v ? [[k, v]] : [])));
  return p.size ? `?${p.toString()}` : '';
};

/** The targets of a project; the search and the kind filter go to the API (standing rule 2). */
export const useTargets = (projectId: string, query: Record<string, string | undefined>) => useQuery({ queryKey: ['projects', 'targets', projectId, 'list', query], placeholderData: keepPreviousData, queryFn: () => apiClient.get<TargetsDto>(`${root(projectId)}${params(query)}`) });
export const useTarget = (projectId: string, id: string | null) => useQuery({ queryKey: ['projects', 'targets', projectId, 'one', id], enabled: !!id, queryFn: () => apiClient.get<TargetDetailDto>(`${root(projectId)}/${id}`) });
export const useWorkUpdates = (projectId: string, workId: string | null) => useQuery({ queryKey: ['projects', 'targets', projectId, 'updates', workId], enabled: !!workId, queryFn: () => apiClient.get<TargetWorkUpdateDto[]>(`${root(projectId)}/works/${workId}/updates`) });

/** Every change refreshes the targets (the list, a page and the logs), the overview card and the project log. */
function useTargetMutation<TIn, TOut>(projectId: string, fn: (input: TIn) => Promise<TOut>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ['projects', 'targets', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'overview', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] })]) });
}

export const useSaveTarget = (projectId: string) => useTargetMutation(projectId, ({ id, ...input }: (TargetInput | TargetUpdateInput) & { id?: string }) => (id ? apiClient.put<TargetDetailDto>(`${root(projectId)}/${id}`, input) : apiClient.post<TargetDetailDto>(root(projectId), input)));
export const useDeleteTarget = (projectId: string) => useTargetMutation(projectId, (id: string) => apiClient.delete(`${root(projectId)}/${id}`));
export const useSaveWork = (projectId: string) => useTargetMutation(projectId, ({ targetId, id, ...input }: TargetWorkInput & { targetId: string; id?: string }) => (id ? apiClient.put(`${root(projectId)}/works/${id}`, input) : apiClient.post(`${root(projectId)}/${targetId}/works`, input)));
export const useDeleteWork = (projectId: string) => useTargetMutation(projectId, (id: string) => apiClient.delete(`${root(projectId)}/works/${id}`));
export const useSetQuantity = (projectId: string) => useTargetMutation(projectId, ({ id, ...input }: TargetQuantityInput & { id: string }) => apiClient.post(`${root(projectId)}/works/${id}/quantity`, input));
export const useAddMeasurement = (projectId: string) => useTargetMutation(projectId, ({ targetId, ...input }: TargetMeasurementInput & { targetId: string }) => apiClient.post(`${root(projectId)}/${targetId}/measurements`, input));
export const useDeleteMeasurement = (projectId: string) => useTargetMutation(projectId, (id: string) => apiClient.delete(`${root(projectId)}/measurements/${id}`));

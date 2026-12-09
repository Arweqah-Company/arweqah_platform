import type { CloseRiskInput, RecordDetailDto, RecordInput, RecordsDto } from '@arweqah-platform/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/api-client';

const root = (projectId: string) => `/projects/${projectId}/records`;
const params = (query: Record<string, string | undefined>) => {
  const p = new URLSearchParams(Object.entries(query).flatMap(([k, v]) => (v ? [[k, v]] : [])));
  return p.size ? `?${p.toString()}` : '';
};

/** The records of a project the caller may read; the search and the type, status and owner filters go to the API (standing rule 2). */
export const useRecords = (projectId: string, query: Record<string, string | undefined>) => useQuery({ queryKey: ['projects', 'records', projectId, 'list', query], placeholderData: keepPreviousData, queryFn: () => apiClient.get<RecordsDto>(`${root(projectId)}${params(query)}`) });
export const useRecord = (projectId: string, id: string | null) => useQuery({ queryKey: ['projects', 'records', projectId, 'one', id], enabled: !!id, queryFn: () => apiClient.get<RecordDetailDto>(`${root(projectId)}/${id}`) });

/** Every change refreshes the records and the project log. */
function useRecordMutation<TIn, TOut>(projectId: string, fn: (input: TIn) => Promise<TOut>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ['projects', 'records', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] })]) });
}

export const useSaveRecord = (projectId: string) => useRecordMutation(projectId, ({ id, ...input }: RecordInput & { id?: string }) => (id ? apiClient.put<RecordDetailDto>(`${root(projectId)}/${id}`, input) : apiClient.post<RecordDetailDto>(root(projectId), input)));
export const useDeleteRecord = (projectId: string) => useRecordMutation(projectId, (id: string) => apiClient.delete(`${root(projectId)}/${id}`));
export const useCloseRisk = (projectId: string) => useRecordMutation(projectId, ({ id, ...input }: CloseRiskInput & { id: string }) => apiClient.post<RecordDetailDto>(`${root(projectId)}/${id}/close`, input));
export const useReopenRisk = (projectId: string) => useRecordMutation(projectId, (id: string) => apiClient.post<RecordDetailDto>(`${root(projectId)}/${id}/reopen`, {}));
export const useCompleteAction = (projectId: string) => useRecordMutation(projectId, ({ id, index }: { id: string; index: number }) => apiClient.post<RecordDetailDto>(`${root(projectId)}/${id}/actions/${index}/complete`, {}));

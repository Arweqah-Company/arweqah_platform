import type { CustomReportResultDto, ReportDefinition, ReportSourceDto, SavedReportDto, SavedReportInput, SavedReportsDto } from '@arweqah-platform/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/api-client';

const root = (projectId: string) => `/projects/${projectId}`;

/** The sources the caller's role may read, with their fields. */
export const useReportSources = (projectId: string) => useQuery({ queryKey: ['projects', 'report-builder', projectId, 'sources'], queryFn: () => apiClient.get<ReportSourceDto[]>(`${root(projectId)}/report-builder/sources`) });

/** One run of a definition; the previous result stays on screen while the next one loads. */
export const useRunReport = (projectId: string, definition: ReportDefinition | null) =>
  useQuery({ queryKey: ['projects', 'report-builder', projectId, 'run', definition], enabled: !!definition, placeholderData: keepPreviousData, queryFn: () => apiClient.post<CustomReportResultDto>(`${root(projectId)}/report-builder/run`, definition) });

export const useSavedReports = (projectId: string) => useQuery({ queryKey: ['projects', 'report-builder', projectId, 'saved'], queryFn: () => apiClient.get<SavedReportsDto>(`${root(projectId)}/saved-reports`) });

function useSavedMutation<TIn, TOut>(projectId: string, fn: (input: TIn) => Promise<TOut>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => client.invalidateQueries({ queryKey: ['projects', 'report-builder', projectId, 'saved'] }) });
}

export const useCreateSavedReport = (projectId: string) => useSavedMutation(projectId, (input: SavedReportInput) => apiClient.post<SavedReportDto>(`${root(projectId)}/saved-reports`, input));
export const useUpdateSavedReport = (projectId: string) => useSavedMutation(projectId, ({ id, ...input }: SavedReportInput & { id: string }) => apiClient.put<SavedReportDto>(`${root(projectId)}/saved-reports/${id}`, input));
export const useDeleteSavedReport = (projectId: string) => useSavedMutation(projectId, (id: string) => apiClient.delete(`${root(projectId)}/saved-reports/${id}`));

import type { DetailedReportDto, DetailReportType, ReportCreateInput, ReportDetailDto, ReportDraftInput, ReportPrintInput, ReportSettingsDto, ReportsDto } from '@arweqah-platform/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/api-client';

const root = (projectId: string) => `/projects/${projectId}/reports`;
const settingsUrl = (projectId: string) => `/projects/${projectId}/report-settings`;

export const useReports = (projectId: string) => useQuery({ queryKey: ['projects', 'reports', projectId, 'list'], queryFn: () => apiClient.get<ReportsDto>(root(projectId)) });
/** One report in the copy asked for: the owner party's copy is built by the API, never trimmed on the screen. */
export const useReport = (projectId: string, id: string | null, version: 'internal' | 'owner') => useQuery({ queryKey: ['projects', 'reports', projectId, 'one', id, version], enabled: !!id, queryFn: () => apiClient.get<ReportDetailDto>(`${root(projectId)}/${id}?version=${version}`) });
export const useReportSettings = (projectId: string) => useQuery({ queryKey: ['projects', 'reports', projectId, 'settings'], queryFn: () => apiClient.get<ReportSettingsDto>(settingsUrl(projectId)) });

/** Every change refreshes the reports and the project log. */
function useReportMutation<TIn, TOut>(projectId: string, fn: (input: TIn) => Promise<TOut>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ['projects', 'reports', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] })]) });
}

export const useCreateReport = (projectId: string) => useReportMutation(projectId, (input: ReportCreateInput) => apiClient.post<ReportDetailDto>(root(projectId), input));
export const useSaveReport = (projectId: string) => useReportMutation(projectId, ({ id, ...input }: ReportDraftInput & { id: string }) => apiClient.put<ReportDetailDto>(`${root(projectId)}/${id}`, input));
export const useDeleteReport = (projectId: string) => useReportMutation(projectId, (id: string) => apiClient.delete(`${root(projectId)}/${id}`));
export const useIssueReport = (projectId: string) => useReportMutation(projectId, (id: string) => apiClient.post<ReportDetailDto>(`${root(projectId)}/${id}/issue`, {}));
export const useCorrectReport = (projectId: string) => useReportMutation(projectId, (id: string) => apiClient.post<ReportDetailDto>(`${root(projectId)}/${id}/correct`, {}));
export const useShareReport = (projectId: string) => useReportMutation(projectId, ({ id, shared }: { id: string; shared: boolean }) => apiClient.put<ReportDetailDto>(`${root(projectId)}/${id}/share`, { shared }));
export const useSaveReportToFiles = (projectId: string) => useReportMutation(projectId, ({ id, version }: { id: string; version: 'internal' | 'owner' }) => apiClient.post<void>(`${root(projectId)}/${id}/save-to-files?version=${version}`, {}));
export const reportPdfUrl = (projectId: string, id: string, version: 'internal' | 'owner', lang: 'ar' | 'en' = 'ar') => `/api${root(projectId)}/${id}/pdf?version=${version}&lang=${lang}`;
export const useSaveReportSettings = (projectId: string) => useReportMutation(projectId, (input: ReportSettingsDto) => apiClient.put<ReportSettingsDto>(settingsUrl(projectId), input));

/** One detailed report (a live table); the API asks for the key of the page behind it (payments, costs). */
export const useDetailReport = (projectId: string, type: DetailReportType) => useQuery({ queryKey: ['projects', 'reports', projectId, 'detail', type], queryFn: () => apiClient.get<DetailedReportDto>(`/projects/${projectId}/report-detail?type=${type}`) });

/** A table as the screen shows it, to be printed as a PDF or filed under «Periodic reports». */
export const printReportPdf = (projectId: string, input: ReportPrintInput) => apiClient.postBlob(`/projects/${projectId}/report-print/pdf`, input);
export const useSaveReportPrint = (projectId: string) => useMutation({ mutationFn: (input: ReportPrintInput) => apiClient.post<void>(`/projects/${projectId}/report-print/save-to-files`, input) });

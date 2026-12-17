import type { OverviewDetailsDto, OverviewSummaryDto, ProjectAboutInput } from '@arweqah-platform/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/api-client';

const root = (projectId: string) => `/projects/${projectId}/overview`;

/** The summary cards of the overview (one request; a card the role may not see is not in the answer). */
export const useOverviewSummary = (projectId: string, enabled: boolean) => useQuery({ queryKey: ['projects', 'overview', projectId, 'summary'], enabled, queryFn: () => apiClient.get<OverviewSummaryDto>(`${root(projectId)}/summary`) });

/** The cards of the «About the project and its details» tab. */
export const useOverviewDetails = (projectId: string, enabled: boolean) => useQuery({ queryKey: ['projects', 'overview', projectId, 'details'], enabled, queryFn: () => apiClient.get<OverviewDetailsDto>(`${root(projectId)}/details`) });

/** Saves the free text «Summary and goals»; the details and the project log are read again. */
export function useSaveAbout(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: ProjectAboutInput) => apiClient.put<void>(`${root(projectId)}/about`, input),
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ['projects', 'overview', projectId] }), client.invalidateQueries({ queryKey: ['projects', 'activity', projectId] })]),
  });
}

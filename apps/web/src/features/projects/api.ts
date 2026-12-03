import type { PortfolioPersonDto, ProjectDto, ProjectOptionsDto, UpsertProjectInput } from '@arweqah-platform/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/api-client';

const search = (query: Record<string, string | undefined>) => {
  const params = new URLSearchParams(Object.entries(query).flatMap(([k, v]) => (v ? [[k, v]] : [])));
  return params.size ? `?${params.toString()}` : '';
};

/** The filters and the search go to the API (standing rule 2). */
export const useProjects = (query: Record<string, string | undefined>) => useQuery({ queryKey: ['projects', query], placeholderData: keepPreviousData, queryFn: () => apiClient.get<ProjectDto[]>(`/projects${search(query)}`) });
export const useProjectOptions = () => useQuery({ queryKey: ['project-options'], queryFn: () => apiClient.get<ProjectOptionsDto>('/projects/options') });
export const useProjectPeople = (term: string, enabled: boolean) => useQuery({ queryKey: ['project-people', term], enabled, queryFn: () => apiClient.get<PortfolioPersonDto[]>(`/projects/people?q=${encodeURIComponent(term)}`) });

function useProjectMutation<TIn, TOut>(fn: (input: TIn) => Promise<TOut>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: ['projects'] }), client.invalidateQueries({ queryKey: ['project-options'] }), client.invalidateQueries({ queryKey: ['portfolios'] }), client.invalidateQueries({ queryKey: ['clients'] })]),
  });
}

export const useSaveProject = () => useProjectMutation(({ id, ...input }: UpsertProjectInput & { id?: string }) => (id ? apiClient.put<ProjectDto>(`/projects/${id}`, input) : apiClient.post<ProjectDto>('/projects', input)));
export const useDeleteProject = () => useProjectMutation((id: string) => apiClient.delete(`/projects/${id}`));

/** One project for its page (the hero and the details). */
export const useProject = (id: string | undefined) => useQuery({ queryKey: ['projects', 'one', id], enabled: !!id, queryFn: () => apiClient.get<ProjectDto>(`/projects/${id}`) });

import type { ProjectRoleDto, ProjectRoleNameInput } from '@arweqah-platform/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/api-client';

export const useProjectRoles = () => useQuery({ queryKey: ['project-roles'], queryFn: () => apiClient.get<ProjectRoleDto[]>('/project-roles') });

function useRoleMutation<TIn, TOut>(fn: (input: TIn) => Promise<TOut>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => client.invalidateQueries({ queryKey: ['project-roles'] }) });
}

type SaveInput = ProjectRoleNameInput & { id?: string };
export const useSaveProjectRole = () => useRoleMutation(({ id, ...input }: SaveInput) => (id ? apiClient.put<ProjectRoleDto>(`/project-roles/${id}`, input) : apiClient.post<ProjectRoleDto>('/project-roles', input)));
export const useDeleteProjectRole = () => useRoleMutation((id: string) => apiClient.delete(`/project-roles/${id}`));

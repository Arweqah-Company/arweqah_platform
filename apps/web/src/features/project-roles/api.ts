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

/** Sets the team keys of a role. The checkboxes follow the change at once; a refusal puts them back. */
export function useSetRoleKeys() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, keys }: { id: string; keys: string[] }) => apiClient.put<ProjectRoleDto>(`/project-roles/${id}/keys`, { keys }),
    onMutate: ({ id, keys }) => {
      // The tick shows at once (nothing is awaited): a list request still on its way is cancelled first (its cancel reverts the cache synchronously), then the new keys are written.
      void client.cancelQueries({ queryKey: ['project-roles'] });
      const before = client.getQueryData<ProjectRoleDto[]>(['project-roles']);
      client.setQueryData<ProjectRoleDto[]>(['project-roles'], (rows) => rows?.map((r) => (r.id === id ? { ...r, keys } : r)));
      return { before };
    },
    onError: (_error, _vars, context) => client.setQueryData(['project-roles'], context?.before),
    onSettled: () => client.invalidateQueries({ queryKey: ['project-roles'] }),
  });
}

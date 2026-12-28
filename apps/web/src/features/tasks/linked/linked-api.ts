import type { LinkedTaskInput, LinkedTasksDto, PersonRefDto, ProjectItemOptionDto, ProjectItemRef, ProjectTaskInput } from '@arweqah-platform/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/api-client';

/** The record the tasks belong to, as its API path: `/tickets/:id` or `/projects/:id`. Its first part is also the cache family it refreshes with. */
export type LinkedBase = `/tickets/${string}` | `/projects/${string}`;
const family = (base: LinkedBase) => base.split('/')[1]!;
const key = (base: LinkedBase, ...rest: string[]) => [family(base), 'linked-tasks', base, ...rest];

export const useLinkedTasks = (base: LinkedBase, enabled = true) => useQuery({ queryKey: key(base), enabled, queryFn: () => apiClient.get<LinkedTasksDto>(`${base}/tasks`) });
export const useLinkedAssignees = (base: LinkedBase, search: string) =>
  useQuery({ queryKey: key(base, 'assignees', search), staleTime: 30_000, placeholderData: keepPreviousData, queryFn: () => apiClient.get<PersonRefDto[]>(`${base}/tasks/assignees`, { search }) });
export const useProjectItems = (base: LinkedBase, enabled: boolean) => useQuery({ queryKey: key(base, 'items'), enabled, queryFn: () => apiClient.get<ProjectItemOptionDto[]>(`${base}/tasks/items`) });

function useLinkedMutation<TIn>(base: LinkedBase, fn: (input: TIn) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => client.invalidateQueries({ queryKey: [family(base)] }) });
}

export const useCreateLinkedTask = (base: LinkedBase) => useLinkedMutation(base, (input: LinkedTaskInput | ProjectTaskInput) => apiClient.post(`${base}/tasks`, input));
export const useSetTaskItem = (base: LinkedBase) => useLinkedMutation(base, ({ taskId, item }: { taskId: string; item: ProjectItemRef | null }) => apiClient.put(`${base}/tasks/${taskId}/item`, { item }));

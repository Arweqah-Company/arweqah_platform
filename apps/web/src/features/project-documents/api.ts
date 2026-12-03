import type { CreateProjectDocumentInput, ProjectDocumentDto, UpdateProjectDocumentInput } from '@arweqah-platform/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/api-client';

export const useProjectDocuments = () => useQuery({ queryKey: ['project-documents'], queryFn: () => apiClient.get<ProjectDocumentDto[]>('/project-documents') });

function useDocumentMutation<TIn, TOut>(fn: (input: TIn) => Promise<TOut>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => client.invalidateQueries({ queryKey: ['project-documents'] }) });
}

type SaveInput = (CreateProjectDocumentInput | UpdateProjectDocumentInput) & { id?: string };
export const useSaveProjectDocument = () => useDocumentMutation(({ id, ...input }: SaveInput) => (id ? apiClient.put<ProjectDocumentDto>(`/project-documents/${id}`, input) : apiClient.post<ProjectDocumentDto>('/project-documents', input)));
export const useDeleteProjectDocument = () => useDocumentMutation((id: string) => apiClient.delete(`/project-documents/${id}`));

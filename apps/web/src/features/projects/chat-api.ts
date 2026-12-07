import type { ChatPersonDto, ChatThreadDto, ChatThreadsDto, CreateChatMessageInput } from '@arweqah-platform/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/api-client';

const root = (projectId: string) => `/projects/${projectId}/chat`;
const KEY = (projectId: string) => ['projects', 'chat', projectId] as const;

export const useChatThreads = (projectId: string) => useQuery({ queryKey: [...KEY(projectId), 'threads'], queryFn: () => apiClient.get<ChatThreadsDto>(`${root(projectId)}/threads`), refetchInterval: 30_000 });
export const useChatThread = (projectId: string, ref: string) => useQuery({ queryKey: [...KEY(projectId), 'thread', ref], queryFn: () => apiClient.get<ChatThreadDto>(`${root(projectId)}/${ref}`), refetchInterval: 15_000 });

/** The team people a message may mention, matching what was typed after the `@` (the shape `MentionTextarea` asks for). */
export const useChatPeople = (projectId: string, search: string, enabled: boolean) => useQuery({ queryKey: [...KEY(projectId), 'people', search], enabled, staleTime: 30_000, queryFn: () => apiClient.get<ChatPersonDto[]>(`${root(projectId)}/people`, { search }) });

type Call = { path: string; method: 'post' | 'put' | 'delete'; body?: unknown };

/** Every change reads the inbox and the thread again. */
export function useChatCall(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ path, method, body }: Call) => (method === 'delete' ? apiClient.delete(`${root(projectId)}${path}`) : method === 'put' ? apiClient.put<unknown>(`${root(projectId)}${path}`, body) : apiClient.post<unknown>(`${root(projectId)}${path}`, body)),
    onSuccess: () => client.invalidateQueries({ queryKey: KEY(projectId) }),
  });
}

export const sendCall = (ref: string, body: Partial<CreateChatMessageInput>): Call => ({ path: `/${ref}/messages`, method: 'post', body });
export const editCall = (ref: string, id: string, body: string): Call => ({ path: `/${ref}/messages/${id}`, method: 'put', body: { body } });
export const removeCall = (ref: string, id: string): Call => ({ path: `/${ref}/messages/${id}`, method: 'delete' });
export const shareCall = (ref: string, id: string, shared: boolean): Call => ({ path: `/${ref}/messages/${id}/share`, method: 'put', body: { shared } });
export const readCall = (ref: string): Call => ({ path: `/${ref}/read`, method: 'post' });
export const readAllCall: Call = { path: '/read-all', method: 'post' };
export const chatFileBase = (projectId: string, ref: string, messageId: string): string => `${root(projectId)}/${ref}/messages/${messageId}/files`;

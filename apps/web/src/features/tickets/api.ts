import type { ReassignTicketInput } from '@arweqah-platform/shared';
import type {
  ArchiveClosedInput,
  ArchiveClosedResultDto,
  TicketArchiveSettingsDto,
  TicketArchiveSettingsInput,
  CreateTicketInput,
  EditTicketReplyInput,
  ReactionInput,
  PersonRefDto,
  TicketCatalogDto,
  TicketDeskDto,
  TicketDeskSettingsInput,
  TicketDto,
  TicketFilterOptionsDto,
  TicketFiguresDto,
  TicketReplyInput,
  TicketTypeDto,
  TicketTypeInput,
} from '@arweqah-platform/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/api-client';

const KEY = 'tickets';

/** What the "new ticket" form offers: departments, their types, usual durations. */
export const useTicketCatalog = (enabled = true) => useQuery({ queryKey: [KEY, 'catalog'], enabled, queryFn: () => apiClient.get<TicketCatalogDto>('/tickets/catalog'), staleTime: 30_000 });

export const useTicketOptions = () => useQuery({ queryKey: [KEY, 'options'], queryFn: () => apiClient.get<TicketFilterOptionsDto>('/tickets/options') });

/** The @ list of a ticket's reply box: people matching what was typed after the @ (only while the list is open). */
export const useTicketMentionables = (ticketId: string, search: string, enabled: boolean) =>
  useQuery({ queryKey: [KEY, 'mentionables', ticketId, search], enabled, staleTime: 30_000, queryFn: () => apiClient.get<PersonRefDto[]>(`/tickets/${ticketId}/mentionables`, { search }) });

export const useTicket = (id: string | undefined) => useQuery({ queryKey: [KEY, 'one', id], enabled: !!id, queryFn: () => apiClient.get<TicketDto>(`/tickets/${id}`) });

/** Every change refreshes the lists, the open ticket and the figures. */
function useTicketMutation<TIn, TOut>(fn: (input: TIn) => Promise<TOut>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => client.invalidateQueries({ queryKey: [KEY] }) });
}

export const useCreateTicket = () => useTicketMutation((input: CreateTicketInput) => apiClient.post<TicketDto>('/tickets', input));
export const useTicketReply = (id: string) => useTicketMutation((input: TicketReplyInput) => apiClient.post<TicketDto>(`/tickets/${id}/replies`, input));

/** A change inside the conversation answers with the whole ticket, which replaces what is cached (the lists and figures do not change). */
function useConversationMutation<TIn>(ticketId: string, send: (input: TIn) => Promise<TicketDto>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: send, onSuccess: (data) => client.setQueryData([KEY, 'one', ticketId], data) });
}

/** The new text of one's own reply. */
export const useEditTicketReply = (id: string) =>
  useConversationMutation(id, ({ eventId, ...body }: EditTicketReplyInput & { eventId: string }) => apiClient.request<TicketDto>(`/tickets/${id}/events/${eventId}`, { method: 'PATCH', body }));

/** Deletes one's own reply; its place stays (FR-252). */
export const useDeleteReply = (id: string) => useConversationMutation(id, (eventId: string) => apiClient.request<TicketDto>(`/tickets/${id}/events/${eventId}`, { method: 'DELETE' }));

export const useReactToReply = (id: string) =>
  useConversationMutation(id, ({ eventId, ...body }: ReactionInput & { eventId: string }) => apiClient.request<TicketDto>(`/tickets/${id}/events/${eventId}/reaction`, { method: 'PUT', body }));

export const useUnreactToReply = (id: string) =>
  useConversationMutation(id, (eventId: string) => apiClient.request<TicketDto>(`/tickets/${id}/events/${eventId}/reaction`, { method: 'DELETE' }));

export type TicketAction = 'request-close' | 'confirm-close' | 'decline-close' | 'close-without-execution' | 'reopen';
export const useTicketAction = (id: string) => useTicketMutation((input: { action: TicketAction; message?: string; rating?: number }) => apiClient.post<TicketDto>(`/tickets/${id}/${input.action}`, { message: input.message || undefined, rating: input.rating }));

/** Who the ticket may be handed to (inside the reach of the reassign key), by what was typed. */
export const useTicketAssignees = (ticketId: string, search: string) =>
  useQuery({ queryKey: [KEY, 'reassign-candidates', ticketId, search], staleTime: 30_000, queryFn: () => apiClient.get<PersonRefDto[]>(`/tickets/${ticketId}/assignees`, { search }), placeholderData: keepPreviousData });
/**
 * The deleted ticket's own query is dropped, not refetched: the refetch would answer 404 and be retried for seconds while the button
 * waits. The lists and figures refresh in the background; the page does not wait for them.
 */
export function useDeleteTicket(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.request<void>(`/tickets/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      client.removeQueries({ queryKey: [KEY, 'one', id] });
      void client.invalidateQueries({ queryKey: [KEY] });
    },
  });
}
/** Archiving closed tickets, for the person only (FR-233): one ticket, a ticket taken back, and every closed ticket the list shows. */
export const useArchiveTicket = (id: string) => useTicketMutation(() => apiClient.request<void>(`/tickets/${id}/archive`, { method: 'POST' }));
export const useRestoreTicket = (id: string) => useTicketMutation(() => apiClient.request<void>(`/tickets/${id}/restore`, { method: 'POST' }));
export const useArchiveClosed = () => useTicketMutation((input: ArchiveClosedInput) => apiClient.post<ArchiveClosedResultDto>('/tickets/archive-closed', input));

/** The platform's days for the automatic archive (setup page, for whoever holds the key). */
export const useArchiveSettings = (enabled: boolean) => useQuery({ queryKey: [KEY, 'archive-settings'], enabled, queryFn: () => apiClient.get<TicketArchiveSettingsDto>('/tickets/setup/archive') });
export const useSaveArchiveSettings = () => useTicketMutation((input: TicketArchiveSettingsInput) => apiClient.put<TicketArchiveSettingsDto>('/tickets/setup/archive', input));
export const useChooseHandler = (id: string) => useTicketMutation((handlerUserId: string) => apiClient.post<TicketDto>(`/tickets/${id}/handler`, { handlerUserId }));
/** Hands the ticket over. No answer (204) means the person no longer sees it: its cached copy is dropped instead of refetched. */
export function useTicketReassign(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: ReassignTicketInput) => apiClient.post<TicketDto | undefined>(`/tickets/${id}/reassign`, input),
    onSuccess: (ticket) => {
      if (!ticket) client.removeQueries({ queryKey: [KEY, 'one', id] });
      void client.invalidateQueries({ queryKey: [KEY], predicate: (q) => !!ticket || q.queryKey[1] !== 'one' });
    },
  });
}

// ------------------------------------------------------------------ setup (by the key and its scope)

export const useSetupDesks = () => useQuery({ queryKey: [KEY, 'setup'], queryFn: () => apiClient.get<TicketDeskDto[]>('/tickets/setup/desks') });

export const useSaveDesk = (deskId: string) => useTicketMutation((input: TicketDeskSettingsInput) => apiClient.put<TicketDeskDto>(`/tickets/setup/desks/${deskId}`, input));

export const useSaveType = (deskId: string) =>
  useTicketMutation((input: { typeId?: string; values: TicketTypeInput }) =>
    input.typeId ? apiClient.put<TicketTypeDto>(`/tickets/setup/desks/${deskId}/types/${input.typeId}`, input.values) : apiClient.post<TicketTypeDto>(`/tickets/setup/desks/${deskId}/types`, input.values),
  );

export const useRemoveType = (deskId: string) => useTicketMutation((typeId: string) => apiClient.request<{ deleted: boolean }>(`/tickets/setup/desks/${deskId}/types/${typeId}`, { method: 'DELETE' }));

export const useAssignees = (deskId: string, search: string) =>
  useQuery({ queryKey: [KEY, 'assignees', deskId, search], queryFn: () => apiClient.get<PersonRefDto[]>(`/tickets/setup/desks/${deskId}/assignees`, { q: search }), placeholderData: keepPreviousData });

/** What the figures page is about: a department (empty = all) and, inside it, a person (empty = everyone). */
export interface FiguresChoice {
  deskId: string;
  userId: string;
}

const figuresQuery = ({ deskId, userId }: FiguresChoice, extra: Record<string, string> = {}): string => {
  const query = new URLSearchParams({ ...(deskId && { deskId }), ...(userId && { userId }), ...extra }).toString();
  return query ? `?${query}` : '';
};

/** The figures of the choice; the last answer stays while the next one loads. */
export const useFigures = (choice: FiguresChoice) =>
  useQuery({ queryKey: [KEY, 'figures', choice.deskId, choice.userId], placeholderData: keepPreviousData, queryFn: () => apiClient.get<TicketFiguresDto>(`/tickets/figures${figuresQuery(choice)}`) });

export const figuresReport = (choice: FiguresChoice, lang: string): Promise<Blob> => apiClient.blob(`/tickets/figures/report${figuresQuery(choice, { lang })}`);

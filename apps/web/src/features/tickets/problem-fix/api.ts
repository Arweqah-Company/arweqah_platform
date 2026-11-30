import type { ProblemFixRunDto, ProblemFixSettingsDto, ProblemFixSettingsInput, ProblemFixTicketDto, ProblemFixTypeOptionDto } from '@arweqah-platform/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/api-client';

const KEY = 'problem-fix';
/** While a run is active the card asks again at this pace (the workflow reports its steps on its own). */
export const POLL_MS = 15_000;

/** Asks again while a run is active, never after it ended. */
export const pollInterval = (data: ProblemFixTicketDto | undefined): number | false => (data?.active ? POLL_MS : false);

/** The state of the fix of one ticket: may the button show, the run now active and the earlier ones. Asked again every 15 seconds while a run is active. */
export const useProblemFixState = (ticketId: string, enabled: boolean) =>
  useQuery({
    queryKey: [KEY, 'ticket', ticketId],
    enabled,
    queryFn: () => apiClient.get<ProblemFixTicketDto>(`/tickets/${ticketId}/claude-fix`),
    refetchInterval: (query) => pollInterval(query.state.data),
  });

export function useStartProblemFix(ticketId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.post<ProblemFixRunDto>(`/tickets/${ticketId}/claude-fix`),
    // The list's row icon goes away once a run is active, so the tickets lists are asked again too.
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: [KEY, 'ticket', ticketId] }), client.invalidateQueries({ queryKey: ['tickets'] })]),
  });
}

export function useStopProblemFix(ticketId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (runId: string) => apiClient.post<ProblemFixRunDto>(`/tickets/${ticketId}/claude-fix/${runId}/stop`),
    onSuccess: () => client.invalidateQueries({ queryKey: [KEY, 'ticket', ticketId] }),
  });
}

export const useProblemFixSettings = () => useQuery({ queryKey: [KEY, 'settings'], queryFn: () => apiClient.get<ProblemFixSettingsDto>('/problem-fix-settings') });

/** Every ticket type, for the list the administrator picks the fix's types from. */
export const useProblemFixTypes = () => useQuery({ queryKey: [KEY, 'types'], queryFn: () => apiClient.get<ProblemFixTypeOptionDto[]>('/problem-fix-settings/ticket-types') });

export function useSaveProblemFixSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: ProblemFixSettingsInput) => apiClient.put<ProblemFixSettingsDto>('/problem-fix-settings', input),
    onSuccess: () => client.invalidateQueries({ queryKey: [KEY] }),
  });
}

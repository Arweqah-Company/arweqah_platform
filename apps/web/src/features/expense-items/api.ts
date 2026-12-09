import type { CreateExpenseItemInput, ExpenseItemDto, ExpenseStatsDto, UpdateExpenseItemInput } from '@arweqah-platform/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/api-client';

export const useExpenseItems = () => useQuery({ queryKey: ['expense-items'], queryFn: () => apiClient.get<ExpenseItemDto[]>('/expense-items') });

/** The statistics window of one node; asked only while the window is open. */
export const useExpenseStats = (id: string) => useQuery({ queryKey: ['expense-items', 'stats', id], queryFn: () => apiClient.get<ExpenseStatsDto>(`/expense-items/${id}/stats`) });

function useExpenseMutation<TIn, TOut>(fn: (input: TIn) => Promise<TOut>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => client.invalidateQueries({ queryKey: ['expense-items'] }) });
}

type SaveInput = (CreateExpenseItemInput | UpdateExpenseItemInput) & { id?: string };
export const useSaveExpenseItem = () => useExpenseMutation(({ id, ...input }: SaveInput) => (id ? apiClient.put<ExpenseItemDto>(`/expense-items/${id}`, input) : apiClient.post<ExpenseItemDto>('/expense-items', input)));
export const useDeleteExpenseItem = () => useExpenseMutation((id: string) => apiClient.delete(`/expense-items/${id}`));

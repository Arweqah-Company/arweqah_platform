import type { AddPortfolioManagerInput, DesignatePortfolioInput, PortfolioDetailsDto, PortfolioDto, PortfolioPersonDto } from '@arweqah-platform/shared';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/api-client';

export interface UnitChoice { id: string; nameAr: string; nameEn: string; pathAr: string; pathEn: string }

export const usePortfolios = () => useQuery({ queryKey: ['portfolios'], queryFn: () => apiClient.get<PortfolioDto[]>('/portfolios') });
export const usePortfolio = (id: string) => useQuery({ queryKey: ['portfolios', id], queryFn: () => apiClient.get<PortfolioDetailsDto>(`/portfolios/${id}`) });
export const useUnitChoices = (enabled: boolean) => useQuery({ queryKey: ['portfolios', 'unit-choices'], enabled, queryFn: () => apiClient.get<UnitChoice[]>('/portfolios/unit-choices') });
export const usePortfolioPeople = (search: string, enabled: boolean) => useQuery({ queryKey: ['portfolios', 'people', search], enabled, queryFn: () => apiClient.get<PortfolioPersonDto[]>(`/portfolios/people?q=${encodeURIComponent(search)}`) });

const refresh = (client: QueryClient) => client.invalidateQueries({ queryKey: ['portfolios'] });

function usePortfolioMutation<TIn, TOut>(fn: (input: TIn) => Promise<TOut>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => refresh(client) });
}

export const useDesignatePortfolio = () => usePortfolioMutation((input: DesignatePortfolioInput) => apiClient.post<PortfolioDto>('/portfolios', input));
export const useUndesignatePortfolio = () => usePortfolioMutation((id: string) => apiClient.delete(`/portfolios/${id}`));
export const useAddPortfolioManager = (id: string) => usePortfolioMutation((input: AddPortfolioManagerInput) => apiClient.post<PortfolioDto>(`/portfolios/${id}/managers`, input));
export const useRemovePortfolioManager = (id: string) => usePortfolioMutation((userId: string) => apiClient.delete(`/portfolios/${id}/managers/${userId}`));

import type { ValueChangeDto } from '@arweqah-platform/shared';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/core/api/api-client';

/** The entry corrections of one project's agreed values (FR-275, FR-283). */
export const useCorrections = (projectId: string) => useQuery({ queryKey: ['projects', projectId, 'corrections'], queryFn: () => apiClient.get<ValueChangeDto[]>(`/projects/${projectId}/value-corrections`) });

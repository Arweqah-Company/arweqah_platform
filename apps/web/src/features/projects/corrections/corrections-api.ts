import type { ValueChangeDto } from '@arweqah-platform/shared';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/core/api/api-client';

/** The entry corrections of agreed values the person may read (FR-275). */
export const useCorrections = () => useQuery({ queryKey: ['projects', 'corrections'], queryFn: () => apiClient.get<ValueChangeDto[]>('/project-value-corrections') });

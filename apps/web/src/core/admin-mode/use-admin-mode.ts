import type { AdminModeDto, ADMIN_MODE_METHODS } from '@arweqah-platform/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../api/api-client';
import { useMe } from '../auth/session';

type ActivateInput = { code?: string; method?: (typeof ADMIN_MODE_METHODS)[number] };
const OFF: AdminModeDto = { available: false, active: false, expiresAt: null };

/** Platform admin mode of this session: whether it is offered, whether it is on, and the two ways to change it. */
export function useAdminMode() {
  const client = useQueryClient();
  const state = useMe().data?.adminMode ?? OFF;
  /** The mode changes what the person may do, so every list is read again, not only the profile. */
  const refresh = () => client.invalidateQueries();
  const activate = useMutation({ mutationFn: (input: ActivateInput = {}) => apiClient.post<AdminModeDto>('/admin-mode/activate', input), onSuccess: refresh });
  /** For a person without a linked authenticator app: e-mails the code that turns the mode on (FR-279). */
  const sendEmailCode = useMutation({ mutationFn: () => apiClient.post<void>('/admin-mode/email-code') });
  /** Only a person who has not linked an authenticator app may ask for the code by e-mail. */
  const emailCodeAvailable = useMe().data?.authenticatorEnabled === false;
  const deactivate = useMutation({ mutationFn: () => apiClient.post<void>('/admin-mode/deactivate'), onSuccess: refresh });
  /** False while the security setting is off (testing): the switch turns on with one click, no code. */
  const codeRequired = useMe().data?.adminModeCodeRequired !== false;
  return { ...state, codeRequired, emailCodeAvailable, activate, sendEmailCode, deactivate, refresh };
}

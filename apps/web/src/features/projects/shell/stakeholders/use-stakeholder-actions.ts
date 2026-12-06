import type { StakeholderDto, StakeholderPasswordDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useDeleteStakeholder, useGrantAccess, useRegeneratePassword, useRevokeAccess, useUnlockStakeholder } from '../../api';
import type { StakeholderAction } from './stakeholder-actions';

export type StakeholderOpen = { kind: 'form'; item: StakeholderDto | null } | { kind: 'view'; item: StakeholderDto } | { kind: 'confirm'; action: 'delete' | 'revoke' | 'regenerate'; item: StakeholderDto } | { kind: 'password'; result: StakeholderPasswordDto } | { kind: 'invite'; item: StakeholderDto } | null;

/** What a click on a row's icon does: open a window, or run the call (granting and regenerating end with the one-time password window). */
export function useStakeholderActions(projectId: string, setOpen: (open: StakeholderOpen) => void) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const del = useDeleteStakeholder(projectId);
  const grant = useGrantAccess(projectId);
  const regen = useRegeneratePassword(projectId);
  const revoke = useRevokeAccess(projectId);
  const unlock = useUnlockStakeholder(projectId);
  const attempt = async (job: () => Promise<unknown>, done?: string) => {
    try {
      const result = await job();
      if (done) toast.success(done);
      return result;
    } catch (error) {
      toast.error(errorMessage(tc, error));
      return undefined;
    }
  };
  const showPassword = async (job: () => Promise<StakeholderPasswordDto>) => {
    const result = (await attempt(job)) as StakeholderPasswordDto | undefined;
    if (result) setOpen({ kind: 'password', result });
  };
  const run = async (action: StakeholderAction, item: StakeholderDto) => {
    if (action === 'view') setOpen({ kind: 'view', item });
    else if (action === 'edit') setOpen({ kind: 'form', item });
    else if (action === 'invite') setOpen({ kind: 'invite', item });
    else if (action === 'unlock') await attempt(() => unlock.mutateAsync(item.id), t('stake.unlocked'));
    else if (action === 'grant') await showPassword(() => grant.mutateAsync(item.id));
    else setOpen({ kind: 'confirm', action, item });
  };
  const confirm = async (action: 'delete' | 'revoke' | 'regenerate', item: StakeholderDto) => {
    setOpen(null);
    if (action === 'delete') await attempt(() => del.mutateAsync(item.id), t('stake.deleted'));
    else if (action === 'revoke') await attempt(() => revoke.mutateAsync(item.id), t('stake.revoked'));
    else await showPassword(() => regen.mutateAsync(item.id));
  };
  return { run, confirm };
}

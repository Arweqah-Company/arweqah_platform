import type { StakeholderDto } from '@arweqah-platform/shared';
import { Eye, Link2, LockOpen, PenLine, RotateCcw, Send, UserX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { RowAction } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';

export type StakeholderAction = 'view' | 'edit' | 'delete' | 'grant' | 'regenerate' | 'revoke' | 'unlock';

type Run = (action: StakeholderAction, item: StakeholderDto) => void;

/** The icons about the person's access to the owner link (lock, password, withdraw, grant), each with its own key. «Send an invitation» belongs to the owner link's invitation stage, so it stays off. */
function AccessActions({ projectId, item, run }: { projectId: string; item: StakeholderDto; run: Run }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const on = item.access === 'on';
  return (
    <>
      {on && <RowAction label={t('stake.invite')} icon={Send} disabled />}
      {item.locked && can(PROJECT_KEYS.stakeGrant) && <RowAction label={t('stake.unlock')} icon={LockOpen} onClick={() => run('unlock', item)} />}
      {on && can(PROJECT_KEYS.stakeRegen) && <RowAction label={t('stake.regen')} icon={RotateCcw} onClick={() => run('regenerate', item)} />}
      {on && can(PROJECT_KEYS.stakeRevoke) && <RowAction label={t('stake.revoke')} icon={UserX} danger onClick={() => run('revoke', item)} />}
      {!on && can(PROJECT_KEYS.stakeGrant) && <RowAction label={t('stake.grant')} icon={Link2} onClick={() => run('grant', item)} />}
    </>
  );
}

/** The icons on a stakeholder's row; each shows only with its key. */
export function StakeholderActions({ projectId, item, run }: { projectId: string; item: StakeholderDto; run: Run }) {
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  return (
    <>
      <RowAction label={tc('actions.view')} icon={Eye} onClick={() => run('view', item)} />
      {can(PROJECT_KEYS.stakeEdit) && <RowAction label={tc('actions.edit')} icon={PenLine} onClick={() => run('edit', item)} />}
      <AccessActions projectId={projectId} item={item} run={run} />
      {can(PROJECT_KEYS.stakeDelete) && <RowAction label={tc('actions.delete')} icon={TrashBin} danger onClick={() => run('delete', item)} />}
    </>
  );
}

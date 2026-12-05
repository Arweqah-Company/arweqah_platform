import type { StakeholderDto } from '@arweqah-platform/shared';
import { Eye, Link2, PenLine, RotateCcw, Send, UserX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { RowAction } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';

export type StakeholderAction = 'view' | 'edit' | 'delete' | 'grant' | 'regenerate' | 'revoke';

/** The icons on a stakeholder's row; each shows only with its key. «Send an invitation» belongs to the owner link tab (a later release), so it stays off. */
export function StakeholderActions({ projectId, item, run }: { projectId: string; item: StakeholderDto; run: (action: StakeholderAction, item: StakeholderDto) => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const on = item.access === 'on';
  return (
    <>
      <RowAction label={tc('actions.view')} icon={Eye} onClick={() => run('view', item)} />
      {can(PROJECT_KEYS.stakeEdit) && <RowAction label={tc('actions.edit')} icon={PenLine} onClick={() => run('edit', item)} />}
      {on && <RowAction label={t('stake.invite')} icon={Send} disabled />}
      {on && can(PROJECT_KEYS.stakeRegen) && <RowAction label={t('stake.regen')} icon={RotateCcw} onClick={() => run('regenerate', item)} />}
      {on && can(PROJECT_KEYS.stakeRevoke) && <RowAction label={t('stake.revoke')} icon={UserX} danger onClick={() => run('revoke', item)} />}
      {!on && can(PROJECT_KEYS.stakeGrant) && <RowAction label={t('stake.grant')} icon={Link2} onClick={() => run('grant', item)} />}
      {can(PROJECT_KEYS.stakeDelete) && <RowAction label={tc('actions.delete')} icon={TrashBin} danger onClick={() => run('delete', item)} />}
    </>
  );
}

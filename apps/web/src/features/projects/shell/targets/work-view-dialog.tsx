import type { TargetWorkDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { formatDateTime } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { Button, DataTable, DetailsDialog, ProgressBar } from '@/shared/ui';
import { useWorkUpdates } from '../../targets-api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { StatusBadge } from './target-badges';
import { personName } from './targets-model';

function WorkButtons({ projectId, direct, onQuantity, onEdit, onDelete, onClose }: { projectId: string; direct: boolean; onQuantity: () => void; onEdit: () => void; onDelete: () => void; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  return (
    <>
      {direct && can(PROJECT_KEYS.targetAchieved) && <Button onClick={onQuantity}>{t('targets.quantity.title')}</Button>}
      {can(PROJECT_KEYS.targetEdit) && <Button variant="secondary" onClick={onEdit}>{tc('actions.edit')}</Button>}
      {can(PROJECT_KEYS.targetEdit) && <Button variant="danger" onClick={onDelete}>{tc('actions.delete')}</Button>}
      <Button variant="secondary" onClick={onClose}>{tc('actions.close')}</Button>
    </>
  );
}

/** The details of a work: its facts, and for a direct one the achieved quantity with its update log; the buttons «Update the quantity», «Edit» and «Close». */
export function WorkViewDialog({ projectId, work, onQuantity, onEdit, onDelete, onClose }: { projectId: string; work: TargetWorkDto; onQuantity: () => void; onEdit: () => void; onDelete: () => void; onClose: () => void }) {
  const { t, i18n } = useTranslation('projects');
  const direct = work.contribution === 'direct';
  const updates = useWorkUpdates(projectId, direct ? work.id : null);
  const percent = work.planned > 0 ? Math.min(100, Math.round((work.achieved / work.planned) * 100)) : 0;
  return (
    <DetailsDialog
      title={work.name}
      rows={[
        [t('targets.work.kind'), work.kind || null],
        [t('targets.work.owner'), personName(work.owner, i18n.language) || null],
        [t('targets.work.dueOn'), work.dueOn ? <span dir="ltr">{work.dueOn}</span> : null],
        [t('targets.work.status'), <StatusBadge status={work.status} />],
        [t('targets.work.contribution'), t(`targets.work.contributionOption.${work.contribution}`)],
        [t('targets.work.notes'), work.notes || null],
      ]}
      onClose={onClose}
      footer={<WorkButtons projectId={projectId} direct={direct} onQuantity={onQuantity} onEdit={onEdit} onDelete={onDelete} onClose={onClose} />}
    >
      {direct && (
        <div className="mt-4 flex flex-col gap-3">
          <p className="flex items-center gap-3 text-sm"><span>{t('targets.work.achievedOf', { n: formatNumber(work.achieved), planned: formatNumber(work.planned) })}</span><ProgressBar value={percent} label={t('targets.progress')} className="w-32" /></p>
          <DataTable
            caption={t('targets.work.log')}
            rows={updates.data}
            isLoading={updates.isPending}
            error={updates.error}
            empty={t('targets.work.logEmpty')}
            rowKey={(u) => u.id}
            columns={[
              { id: 'at', header: t('targets.work.logWhen'), cell: (u) => <span dir="ltr" className="text-sm">{formatDateTime(u.at)}</span> },
              { id: 'by', header: t('targets.work.logBy'), cell: (u) => personName(u.by, i18n.language) || '—' },
              { id: 'from', header: t('targets.work.logFrom'), cell: (u) => <span dir="ltr">{formatNumber(u.from)}</span> },
              { id: 'to', header: t('targets.work.logTo'), cell: (u) => <span dir="ltr">{formatNumber(u.to)}</span> },
              { id: 'note', header: t('targets.work.logNote'), cell: (u) => u.note || '—' },
            ]}
          />
        </div>
      )}
    </DetailsDialog>
  );
}

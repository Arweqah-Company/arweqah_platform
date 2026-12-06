import type { TargetDetailDto, TargetWorkDto } from '@arweqah-platform/shared';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { formatNumber } from '@/shared/lib/format-number';
import { errorMessage } from '@/shared/lib/error-message';
import { Badge, Button, ConfirmDialog, DataTable, RowAction } from '@/shared/ui';
import { useDeleteWork } from '../../targets-api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { StatusBadge } from './target-badges';
import { personName } from './targets-model';

/** The works under a target: «planned in the works N of Y» (not for a manual target), «Add a work», and the table of works. */
export function WorksCard({ projectId, target, onAdd, onView, onEdit }: { projectId: string; target: TargetDetailDto; onAdd: () => void; onView: (w: TargetWorkDto) => void; onEdit: (w: TargetWorkDto) => void }) {
  const { t, i18n } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const remove = useDeleteWork(projectId);
  const [asking, setAsking] = useState<TargetWorkDto | null>(null);
  const contribution = (w: TargetWorkDto) => (w.contribution === 'direct' ? t('targets.work.adds', { n: formatNumber(w.planned) }) : <Badge tone="neutral">{t('targets.work.contributionOption.indirect')}</Badge>);
  return (
    <section className="flex flex-col gap-3" aria-label={t('targets.work.title')} data-tour="project-targets-works">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h3 className="font-bold">{t('targets.work.title')}</h3><p className="text-sm text-muted">{target.source === 'works' ? t('targets.work.summary', { count: target.worksCount, planned: formatNumber(target.plannedInWorks), target: formatNumber(target.targetValue) }) : t('targets.work.countOnly', { count: target.worksCount })}</p></div>
        {can(PROJECT_KEYS.targetEdit) && <Button onClick={onAdd}><Plus className="size-4" aria-hidden />{t('targets.work.add')}</Button>}
      </div>
      <DataTable<TargetWorkDto>
        caption={t('targets.work.title')}
        rows={target.works}
        empty={t('targets.work.empty')}
        rowKey={(w) => w.id}
        onRowClick={onView}
        columns={[
          { id: 'name', header: t('targets.work.name'), cell: (w) => <b>{w.name}</b> },
          { id: 'owner', header: t('targets.work.owner'), cell: (w) => personName(w.owner, i18n.language) || '—' },
          { id: 'due', header: t('targets.work.dueOn'), cell: (w) => (w.dueOn ? <span dir="ltr" className={w.overdue ? 'font-bold text-danger-text' : undefined}>{w.dueOn}{w.overdue && <> · {t('targets.work.overdue')}</>}</span> : '—') },
          { id: 'status', header: t('targets.work.status'), cell: (w) => <StatusBadge status={w.status} /> },
          { id: 'contribution', header: t('targets.work.contribution'), cell: contribution },
        ]}
        actions={(w) => (can(PROJECT_KEYS.targetEdit) ? <><RowAction label={tc('actions.edit')} icon={Pencil} onClick={() => onEdit(w)} /><RowAction label={tc('actions.delete')} icon={Trash2} danger onClick={() => setAsking(w)} /></> : null)}
      />
      <ConfirmDialog open={!!asking} onOpenChange={(o) => !o && setAsking(null)} tone="danger" title={t('targets.work.confirmDelete', { name: asking?.name ?? '' })} confirmLabel={tc('actions.delete')} onConfirm={async () => { if (!asking) return; try { await remove.mutateAsync(asking.id); toast.success(t('targets.work.deleted')); setAsking(null); } catch (error) { toast.error(errorMessage(tc, error)); } }} />
    </section>
  );
}

import type { OpenActionDto } from '@arweqah-platform/shared';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Badge, DataTable, RowAction } from '@/shared/ui';
import { useCompleteAction } from '../../records-api';
import { personName } from '../targets/targets-model';

/** «Open actions»: every action of every meeting that is not done yet, earliest day first; a late one is marked, and «Complete» (a team member with the meeting's edit key) ticks it. */
export function OpenActionsTable({ projectId, rows, canComplete }: { projectId: string; rows: OpenActionDto[]; canComplete: boolean }) {
  const { t, i18n } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const complete = useCompleteAction(projectId);
  const done = async (a: OpenActionDto) => {
    try {
      await complete.mutateAsync({ id: a.recordId, index: a.index });
      toast.success(t('records.actionCompleted'));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  if (rows.length === 0) return null;
  return (
    <section aria-label={t('records.openActions')} className="flex flex-col gap-2" data-tour="project-records-actions">
      <h3 className="font-bold">{t('records.openActions')}</h3>
      <DataTable<OpenActionDto>
        caption={t('records.openActions')}
        rows={rows}
        empty=""
        rowKey={(a) => `${a.recordId}:${a.index}`}
        columns={[
          { id: 'title', header: t('records.actionTitle'), cell: (a) => <b>{a.title}</b> },
          { id: 'meeting', header: t('records.type.meet'), cell: (a) => a.meeting },
          { id: 'owner', header: t('records.owner'), cell: (a) => personName(a.owner, i18n.language) || '—' },
          { id: 'dueOn', header: t('records.dueOn'), cell: (a) => (a.dueOn ? <span dir="ltr">{a.dueOn}</span> : '—') },
          { id: 'state', header: t('records.state'), cell: (a) => <Badge tone={a.late ? 'danger' : 'neutral'}>{t(a.late ? 'records.status.late' : 'records.status.open')}</Badge> },
          { id: 'actions', header: t('records.actions'), cell: (a) => (canComplete ? <RowAction label={t('records.completeAction')} icon={Check} onClick={() => done(a)} /> : null) },
        ]}
      />
    </section>
  );
}

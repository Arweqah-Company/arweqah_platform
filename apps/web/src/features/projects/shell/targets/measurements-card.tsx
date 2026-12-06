import type { TargetDetailDto, TargetMeasurementDto } from '@arweqah-platform/shared';
import { Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { formatNumber } from '@/shared/lib/format-number';
import { Badge, Button, DataTable, RowAction } from '@/shared/ui';
import { useDeleteMeasurement } from '../../targets-api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { personName } from './targets-model';

/** The measurements of a manually measured target, newest date first; the latest one is marked and is the achieved value. */
export function MeasurementsCard({ projectId, target, onAdd }: { projectId: string; target: TargetDetailDto; onAdd: () => void }) {
  const { t, i18n } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const remove = useDeleteMeasurement(projectId);
  const drop = async (m: TargetMeasurementDto) => {
    try {
      await remove.mutateAsync(m.id);
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <section className="flex flex-col gap-3" aria-label={t('targets.measure.cardTitle')} data-tour="project-targets-measurements">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-bold">{t('targets.measure.cardTitle')}</h3>
        {can(PROJECT_KEYS.targetAchieved) && <Button onClick={onAdd}><Plus className="size-4" aria-hidden />{t('targets.measure.title')}</Button>}
      </div>
      <DataTable<TargetMeasurementDto>
        caption={t('targets.measure.cardTitle')}
        rows={target.measurements}
        empty={t('targets.measure.empty')}
        rowKey={(m) => m.id}
        columns={[
          { id: 'date', header: t('targets.measure.date'), cell: (m) => <span dir="ltr" className="flex items-center gap-2">{m.measuredOn}{m.latest && <Badge tone="success">{t('targets.measure.latest')}</Badge>}</span> },
          { id: 'value', header: t('targets.measure.value'), cell: (m) => <span dir="ltr">{formatNumber(m.value)}</span> },
          { id: 'by', header: t('targets.measure.by'), cell: (m) => personName(m.recordedBy, i18n.language) || '—' },
          { id: 'note', header: t('targets.measure.note'), cell: (m) => m.note || '—' },
        ]}
        actions={(m) => (can(PROJECT_KEYS.targetAchieved) ? <RowAction label={tc('actions.delete')} icon={Trash2} danger onClick={() => drop(m)} /> : null)}
      />
    </section>
  );
}

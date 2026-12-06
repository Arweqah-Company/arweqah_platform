import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Badge, DataTable } from '@/shared/ui';
import type { TargetRowDto } from '@arweqah-platform/shared';
import { useTargets } from '../../targets-api';
import { useProjectKeys } from '../project-access';
import { Achieved } from '../targets/target-badges';

/** The «Targets» card of the overview: each target with its indicator, achieved, required and progress, and the link «All targets». It shows only to a role that may read the targets page. */
export function OverviewTargetsCard({ projectId }: { projectId: string }) {
  const { can } = useProjectKeys(projectId);
  return can('projects.targets.view') ? <TargetsCardBody projectId={projectId} /> : null;
}

function TargetsCardBody({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const targets = useTargets(projectId, {});
  return (
    <section aria-label={t('targets.cardTitle')} className="flex flex-col gap-3 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm shadow-ink/5" data-tour="project-targets-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{t('targets.cardTitle')}</h2>
        <Link className="text-sm font-medium text-link underline" to={`/projects/${projectId}/targets`}>{t('targets.all')}</Link>
      </div>
      <DataTable<TargetRowDto>
        caption={t('targets.cardTitle')}
        rows={targets.data?.rows}
        isLoading={targets.isPending}
        error={targets.error}
        empty={t('targets.cardEmpty')}
        rowKey={(r) => r.id}
        columns={[
          { id: 'name', header: t('targets.name'), cell: (r) => <b>{r.name}</b> },
          { id: 'kind', header: t('targets.kindColumn'), cell: (r) => <Badge tone={r.kind === 'main' ? 'info' : 'neutral'}>{t(`targets.kind.${r.kind}`)}</Badge> },
          { id: 'indicator', header: t('targets.indicator'), cell: (r) => r.indicator },
          { id: 'progress', header: t('targets.achieved'), cell: (r) => <Achieved achieved={r.achieved} target={r.targetValue} unit={r.unit} percent={r.percent} /> },
        ]}
      />
    </section>
  );
}

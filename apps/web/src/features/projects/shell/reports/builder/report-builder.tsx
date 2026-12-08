import { type ReportDefinition, type SavedReportDto } from '@arweqah-platform/shared';
import { RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDebounced } from '@/shared/lib/use-debounced';
import { Alert, Button } from '@/shared/ui';
import { useReportSources, useRunReport } from '../../../report-builder-api';
import { BuilderDesigner } from './builder-designer';
import { emptyDefinition, sameDefinition, sendable } from './builder-model';
import { BuilderResult } from './builder-result';
import { SavedReports } from './saved-reports';

function Builder({ projectId, sources }: { projectId: string; sources: NonNullable<ReturnType<typeof useReportSources>['data']> }) {
  const { t } = useTranslation('projects');
  const first = sources[0] as (typeof sources)[number];
  const [definition, setDefinition] = useState<ReportDefinition>(() => emptyDefinition(first.source, first.fields));
  const [current, setCurrent] = useState<SavedReportDto | null>(null);
  const run = useRunReport(projectId, useDebounced(useMemo(() => sendable(definition), [definition]), 400));
  const open = (report: SavedReportDto | null) => {
    setCurrent(report);
    if (report) setDefinition(report.definition);
  };
  const edited = !current || !sameDefinition(current.definition, definition);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">{current ? t('reports.builder.openedSaved', { name: current.name, edited: edited ? t('reports.builder.edited') : '' }) : t('reports.builder.about')}</p>
        <Button variant="secondary" size="sm" onClick={() => { setCurrent(null); setDefinition(emptyDefinition(first.source, first.fields)); }}><RotateCcw className="size-4" aria-hidden />{t('reports.builder.reset')}</Button>
      </div>
      <BuilderDesigner sources={sources} definition={definition} onChange={setDefinition} />
      <BuilderResult projectId={projectId} result={run.data} error={run.error} loading={run.isPending} />
      <SavedReports projectId={projectId} definition={definition} current={current} onOpen={open} />
    </>
  );
}

/** The «custom report» of the reports tab: the person designs the report they want from the data of the project their role may read, sees it at once, and saves it by name. */
export function ReportBuilder({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const sources = useReportSources(projectId);
  return (
    <section aria-label={t('reports.builder.title')} className="flex flex-col gap-4" data-tour="project-report-builder">
      {sources.data && sources.data.length === 0 && <Alert tone="info">{t('reports.builder.noSources')}</Alert>}
      {sources.error && <Alert tone="danger">{t('reports.builder.loadFailed')}</Alert>}
      {sources.data && sources.data.length > 0 && <Builder projectId={projectId} sources={sources.data} />}
    </section>
  );
}

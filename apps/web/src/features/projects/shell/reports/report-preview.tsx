import type { ReportDetailDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { Badge, ReportAsks, ReportExtra, ReportFiles } from '@/shared/ui';
import { reportWords } from './report-words';
import { formatDate } from '@/shared/lib/format-date';
import { STATUS_TONE, commentSections } from './reports-model';

function Section({ id, title, comment, children }: { id: string; title: string; comment?: string; children?: React.ReactNode }) {
  return (
    <section aria-label={title} data-section={id} className="flex flex-col gap-2 border-t border-neutral-200 pt-3">
      <h4 className="text-sm font-bold text-fg">{title}</h4>
      {children}
      {comment && <p className="rounded-lg bg-neutral-50 p-2 text-sm text-fg">{comment}</p>}
    </section>
  );
}

/** The report as one copy shows it: the internal copy adds the gap against plan; the owner party's copy is built by the API without costs, lessons and the gap. */
export function ReportPreview({ report, version, projectId }: { report: ReportDetailDto; version: 'internal' | 'owner'; projectId: string }) {
  const { t } = useTranslation('projects');
  const words = reportWords(t);
  const file = (id: string, tail: string) => `/projects/${projectId}/reports/${report.id}/files/${id}/${tail}`;
  const f = report.figures;
  const comments = report.sections.comments;
  return (
    <article className="flex flex-col gap-3" data-testid="report-preview">
      <header className="flex flex-wrap items-center gap-2">
        <h3 className="text-lg font-bold">{t('reports.title', { n: report.number })}</h3>
        <Badge tone={report.state === 'issued' ? 'success' : 'neutral'}>{t(`reports.state.${report.state}`)}</Badge>
        {version === 'internal' && <Badge tone="neutral">{t('reports.internalOnly')}</Badge>}
        <span dir="ltr" className="text-sm text-muted">{formatDate(report.periodFrom)} ← {formatDate(report.periodTo)}</span>
      </header>
      <Section id="status" title={t('reports.section.status')} comment={comments.status}>
        <p className="flex flex-wrap items-center gap-2"><Badge tone={STATUS_TONE[report.declaredStatus]}>{t(`reports.status.${report.declaredStatus}`)}</Badge>{version === 'internal' && <span className="text-xs text-muted">{t('reports.computed', { status: t(`reports.status.${f.computedStatus}`) })}</span>}</p>
        <p className="whitespace-pre-line text-sm">{report.summary || '—'}</p>
      </Section>
      <Section id="progress" title={t('reports.section.progress')} comment={comments.progress}>
        <p className="text-sm" dir="ltr">{t('reports.progressLine', { done: f.progress, planned: f.planned })}{version === 'internal' && f.gap > 0 ? ` · ${t('reports.gapLine', { n: f.gap })}` : ''}</p>
      </Section>
      <Section id="deliverables" title={t('reports.section.deliverables')} comment={comments.deliverables}>
        <p className="text-sm">{t('reports.deliverablesLine', { total: f.deliverables, done: f.done, active: f.inProgress })}{f.lateCount > 0 ? ` · ${t('reports.lateLine', { n: f.lateCount })}` : ''}</p>
        <ul className="text-sm">{f.late.map((d) => <li key={d.code}><span dir="ltr">{d.code}</span> {d.name} · {t('reports.daysLate', { n: d.daysLate })}</li>)}</ul>
      </Section>
      <Section id="risks" title={t('reports.section.risks')} comment={comments.risks}>
        {f.risks.length === 0 ? <p className="text-sm text-muted">{t('reports.noRisks')}</p> : <ul className="text-sm">{f.risks.map((r) => <li key={r.id}>{r.title} <Badge tone={r.grade === 'high' ? 'danger' : r.grade === 'medium' ? 'warning' : 'neutral'}>{t(`records.grade.${r.grade}`)}</Badge></li>)}</ul>}
      </Section>
      <Section id="asks" title={t('reports.section.asks')} comment={comments.asks}><ReportAsks asks={f.asks ?? []} words={words} /></Section>
      {commentSections(report.sections.on).filter((s) => !['status', 'progress', 'deliverables', 'asks', 'risks'].includes(s)).map((s) => <Section key={s} id={s} title={t(`reports.section.${s}`)} comment={comments[s]}>{s === 'attachments' ? <ReportFiles files={report.sections.files} preview={(id) => file(id, 'preview')} download={(id) => `/api${file(id, 'content')}`} /> : <ReportExtra id={s} extras={f.extras} words={words} />}</Section>)}
      {report.sections.extra.map((e) => <Section key={e.title} id="extra" title={e.title}><p className="whitespace-pre-line text-sm">{e.body}</p></Section>)}
    </article>
  );
}

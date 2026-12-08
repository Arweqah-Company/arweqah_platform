import type { PortalReportsDto } from '@arweqah-platform/shared';
import type { TFunction } from 'i18next';
import { FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { Badge, EmptyState, ReportAsks, ReportExtra, ReportFiles, type ReportExtrasWords } from '@/shared/ui';
import { portalFilePath, portalFileUrl, usePortalReports } from './api';

const STATUS_TONE = { on_track: 'success', at_risk: 'warning', off_track: 'danger' } as const;
const GRADE_TONE = { high: 'danger', medium: 'warning', low: 'neutral' } as const;
type Report = PortalReportsDto['rows'][number];

function Block({ title, children, comment }: { title: string; children?: React.ReactNode; comment?: string }) {
  return (
    <section aria-label={title} className="flex flex-col gap-1 border-t border-neutral-200 pt-3">
      <h4 className="text-sm font-bold text-fg">{title}</h4>
      {children}
      {comment && <p className="rounded-lg bg-neutral-50 p-2 text-sm text-fg">{comment}</p>}
    </section>
  );
}

const portalWords = (t: TFunction): ReportExtrasWords => ({
  noAsks: t('reports.noAsks'), noRows: t('reports.noRows'), latePayment: t('reports.latePayment'),
  dueOn: (date) => t('reports.dueOn', { date }),
  paymentsLine: (value, collected) => t('reports.paymentsLine', { value, collected }),
  costsLine: (budget, spent, remaining) => t('reports.costsLine', { budget, spent, remaining }),
  days: (n) => t('reports.days', { n }),
  changeStatus: (status) => t(`reports.changeStatus.${status}`, status),
});

function ReportCard({ report, token }: { report: Report; token: string }) {
  const { t } = useTranslation('owner-portal');
  const words = portalWords(t);
  const at = (id: string, tail: string) => `reports/${report.id}/files/${id}/${tail}`;
  const f = report.figures;
  const comments = report.sections.comments;
  return (
    <article className="flex flex-col gap-3 rounded-3xl bg-white p-5 shadow-sm shadow-ink/5">
      <header className="flex flex-wrap items-center gap-2">
        <h3 className="text-base font-bold">{t('reports.title', { n: report.number })}</h3>
        <Badge tone={STATUS_TONE[report.declaredStatus]}>{t(`reports.status.${report.declaredStatus}`)}</Badge>
        <bdi dir="ltr" className="text-sm text-muted">{formatDate(report.periodFrom)} ← {formatDate(report.periodTo)}</bdi>
      </header>
      <Block title={t('reports.summary')} comment={comments.status}><p className="whitespace-pre-line text-sm">{report.summary}</p></Block>
      <Block title={t('reports.progress')} comment={comments.progress}><p className="text-sm">{t('reports.progressLine', { done: f.progress, planned: f.planned })}</p></Block>
      <Block title={t('reports.deliverables')} comment={comments.deliverables}><p className="text-sm">{t('reports.deliverablesLine', { total: f.deliverables, done: f.done, active: f.inProgress })}{f.lateCount > 0 ? ` · ${t('reports.lateLine', { n: f.lateCount })}` : ''}</p></Block>
      {f.risks.length > 0 && <Block title={t('reports.risks')} comment={comments.risks}><ul className="text-sm">{f.risks.map((r) => <li key={r.id}>{r.title} <Badge tone={GRADE_TONE[r.grade]}>{t(`risks.grades.${r.grade}`)}</Badge></li>)}</ul></Block>}
      <Block title={t('reports.asks')} comment={comments.asks}><ReportAsks asks={f.asks ?? []} words={words} /></Block>
      {report.sections.on.map((s) => <Block key={s} title={t(`reports.section.${s}`)} comment={comments[s]}>{s === 'attachments' ? <ReportFiles files={report.sections.files} preview={(id) => portalFilePath(token, at(id, 'preview'))} download={(id) => portalFileUrl(token, at(id, 'content'))} /> : <ReportExtra id={s} extras={f.extras} words={words} />}</Block>)}
      {report.sections.extra.map((e) => <Block key={e.title} title={e.title}><p className="whitespace-pre-line text-sm">{e.body}</p></Block>)}
    </article>
  );
}

/** «Reports»: the status reports the team issued and shared, as this party's copy (the API builds it; nothing internal reaches here). */
export function PortalReports({ token }: { token: string }) {
  const { t } = useTranslation('owner-portal');
  const reports = usePortalReports(token);
  if (reports.data?.rows.length === 0) return <EmptyState icon={FileText} title={t('reports.empty')} />;
  return <div className="flex flex-col gap-4">{(reports.data?.rows ?? []).map((r) => <ReportCard key={r.id} report={r} token={token} />)}</div>;
}

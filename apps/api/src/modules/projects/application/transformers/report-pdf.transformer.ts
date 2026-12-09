import type { ReportDetailDto } from '@arweqah-platform/shared';
import type { PdfSpec } from '../../../../common/application/pdf-renderer';
import { reportPdfWords, type ReportPdfLang } from '../messages/report-pdf.messages';

type Words = ReturnType<typeof reportPdfWords>;
const comments = (report: ReportDetailDto, W: Words): PdfSpec['rows'] => Object.entries(report.sections.comments).filter(([, v]) => v).map(([section, value]) => ({ label: W.comment(W.sections[section] ?? section), value }));

/** A status report as a printable document: the copy asked for (the owner party's copy was already trimmed by the server), in Arabic. */
export function reportPdf(report: ReportDetailDto, projectName: string, version: 'internal' | 'owner', lang: ReportPdfLang = 'ar'): PdfSpec {
  const W = reportPdfWords(lang);
  const f = report.figures;
  return {
    title: `${W.title} ${report.number}`,
    subtitle: `${projectName} · ${report.periodFrom} ← ${report.periodTo}`,
    rtl: lang === 'ar',
    footer: version === 'internal' ? W.internalFooter : undefined,
    rows: [
      { label: W.status, value: W.statuses[report.declaredStatus] ?? report.declaredStatus },
      { label: W.summary, value: report.summary },
      { label: W.progress, value: W.progressValue(f.progress, f.planned) },
      ...(version === 'internal' && f.gap > 0 ? [{ label: W.gap, value: W.gapValue(f.gap) }] : []),
      { label: W.deliverables, value: W.deliverablesValue(f.deliverables, f.done, f.inProgress) },
      ...f.late.map((d) => ({ label: W.late, value: W.lateValue(d.code, d.name, d.daysLate) })),
      { label: W.risks, value: f.risks.length ? f.risks.map((r) => r.title).join('، ') : W.noRisks },
      ...report.sections.on.map((s) => ({ label: W.sections[s] ?? s, value: '—' })),
      ...comments(report, W),
      ...report.sections.extra.map((e) => ({ label: e.title, value: e.body })),
    ],
  };
}

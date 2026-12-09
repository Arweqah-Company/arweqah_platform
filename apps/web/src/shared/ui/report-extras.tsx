import type { ReportAskDto, ReportExtrasDto, ReportFileDto } from '@arweqah-platform/shared';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { FileChip } from './file-chip';

/** The sentences of the report's data blocks, given by the page that draws them (the team's tab and the owner portal each have their own texts). */
export interface ReportExtrasWords {
  noAsks: string;
  noRows: string;
  latePayment: string;
  dueOn: (date: string) => string;
  paymentsLine: (value: string, collected: string) => string;
  costsLine: (budget: string, spent: string, remaining: string) => string;
  days: (n: number) => string;
  changeStatus: (status: string) => string;
}

const LIST = 'list-disc ps-5 text-sm';
type Rows<K extends keyof ReportExtrasDto> = NonNullable<ReportExtrasDto[K]>;
interface Props<K extends keyof ReportExtrasDto> { data: Rows<K>; words: ReportExtrasWords }

/** What the owner party is asked for: the requests it holds now, soonest due first. */
export function ReportAsks({ asks, words }: { asks: ReportAskDto[]; words: ReportExtrasWords }) {
  if (asks.length === 0) return <p className="text-sm text-muted">{words.noAsks}</p>;
  return <ul className={LIST}>{asks.map((a) => <li key={a.code}><span dir="ltr">{a.code}</span> {a.title} · {words.dueOn(formatDate(a.dueAt))}</li>)}</ul>;
}

function Payments({ data, words }: Props<'payments'>) {
  const line = (p: Rows<'payments'>['rows'][number]) => [p.name, `${p.percent}%`, p.amount !== null ? formatNumber(p.amount) : null, p.dueOn ? formatDate(p.dueOn) : null, p.late ? words.latePayment : null].filter(Boolean).join(' · ');
  return (
    <>
      {data.contractValue !== null && <p className="text-sm">{words.paymentsLine(formatNumber(data.contractValue), formatNumber(data.collected ?? 0))}</p>}
      <ul className={LIST}>{data.rows.map((p) => <li key={p.name}>{line(p)}</li>)}</ul>
    </>
  );
}

function Changes({ data, words }: Props<'changes'>) {
  if (data.rows.length === 0) return <p className="text-sm text-muted">{words.noRows}</p>;
  return <ul className={LIST}>{data.rows.map((c) => <li key={c.seq}>{c.title} · {words.changeStatus(c.status)} · {formatNumber(c.valueImpact)} · {words.days(c.durationImpact)}</li>)}</ul>;
}

function Lessons({ data, words }: Props<'lessons'>) {
  if (data.rows.length === 0) return <p className="text-sm text-muted">{words.noRows}</p>;
  return <ul className={LIST}>{data.rows.map((l) => <li key={l.title}>{l.title}</li>)}</ul>;
}

/** The data of one optional section, as the report shows it (nothing when the section has no data). */
export function ReportExtra({ id, extras, words }: { id: string; extras: ReportExtrasDto | undefined; words: ReportExtrasWords }) {
  const e = extras ?? {};
  switch (id) {
    case 'payments': return e.payments ? <Payments data={e.payments} words={words} /> : null;
    case 'changes': return e.changes ? <Changes data={e.changes} words={words} /> : null;
    case 'lessons': return e.lessons ? <Lessons data={e.lessons} words={words} /> : null;
    case 'costs': return e.costs ? <p className="text-sm">{words.costsLine(formatNumber(e.costs.budget), formatNumber(e.costs.spent), formatNumber(e.costs.remaining))}</p> : null;
    default: return null;
  }
}

const TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', pdf: 'application/pdf' };
const typeOf = (name: string): string => TYPES[name.split('.').pop()?.toLowerCase() ?? ''] ?? '';

/** The files uploaded in a report; `preview` and `download` say where each is read (the team's routes or the owner party's). */
export function ReportFiles({ files, preview, download }: { files: ReportFileDto[]; preview: (fileId: string) => string; download: (fileId: string) => string }) {
  return <div className="flex flex-wrap gap-2">{files.map((f) => <FileChip key={f.fileId} file={{ name: f.name, contentType: typeOf(f.name), previewPath: preview(f.fileId), downloadUrl: download(f.fileId) }} />)}</div>;
}

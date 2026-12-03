import type { PlanRowDto } from '@arweqah-platform/shared';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { Badge, Avatar } from '@/shared/ui';
import { ProgressCell } from './progress-cell';

const INDENT = ['ps-0', 'ps-4', 'ps-8', 'ps-12'] as const;
const STATUS_TONE = { not_started: 'neutral', in_progress: 'info', done: 'success', late: 'danger' } as const;

interface Props {
  projectId: string;
  rows: PlanRowDto[];
  collapsed: ReadonlySet<string>;
  onToggle: (id: string) => void;
  canUpdateProgress: boolean;
}

/** A plan row's name: its level indents it, a parent has the open / close arrow, and a milestone says so. */
function NameCell({ row, closed, onToggle }: { row: PlanRowDto; closed: boolean; onToggle: () => void }) {
  const { t } = useTranslation('projects');
  return (
    <span className={`flex items-center gap-1.5 ${INDENT[row.level] ?? INDENT[3]}`}>
      {row.leaf ? <span className="inline-block w-6" /> : <button type="button" aria-expanded={!closed} aria-label={t(closed ? 'plan.expand' : 'plan.collapse', { name: row.name })} onClick={onToggle} className="grid size-6 place-items-center rounded-md text-link hover:bg-neutral-50"><ChevronDown className={`size-4 transition-transform ${closed ? '-rotate-90 rtl:rotate-90' : ''}`} aria-hidden /></button>}
      <span className={row.level < 2 ? 'font-bold' : ''}>{row.name}</span>
      {row.milestone && <Badge tone="warning">{t('plan.milestone')}</Badge>}
    </span>
  );
}

/** The plan table: # (WBS), the item as a collapsible tree, the person in charge, planned start and end, days, progress and status. A parent's dates, days and progress are calculated from its leaves and shown plainly. */
export function PlanTable({ projectId, rows, collapsed, onToggle, canUpdateProgress }: Props) {
  const { t, i18n } = useTranslation('projects');
  const name = (a: PlanRowDto['assignee']) => (a ? (i18n.language === 'ar' ? a.nameAr : a.nameEn) || a.nameAr : '—');
  const head = 'whitespace-nowrap bg-neutral-50 px-3 py-2.5 text-start text-sm font-medium text-muted';
  return (
    <div className="max-h-[70vh] overflow-auto rounded-3xl border border-neutral-200 bg-white">
      <table className="w-full min-w-[56rem] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">{t('shell.tab.plan')}</caption>
        <thead className="sticky top-0 z-10">
          <tr>
            <th scope="col" className={head}>#</th>
            <th scope="col" className={head}>{t('plan.col.item')}</th>
            <th scope="col" className={head}>{t('plan.col.assignee')}</th>
            <th scope="col" className={head}>{t('plan.col.start')}</th>
            <th scope="col" className={head}>{t('plan.col.end')}</th>
            <th scope="col" className={head}>{t('plan.col.days')}</th>
            <th scope="col" className={head}>{t('plan.col.progress')}</th>
            <th scope="col" className={head}>{t('plan.col.status')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className={row.leaf ? '' : 'bg-neutral-50'}>
              <td className="border-t border-neutral-200 px-3 py-2 text-muted"><span dir="ltr">{row.wbs}</span></td>
              <td className="border-t border-neutral-200 px-3 py-2"><NameCell row={row} closed={collapsed.has(row.id)} onToggle={() => onToggle(row.id)} /></td>
              <td className="border-t border-neutral-200 px-3 py-2">{row.assignee ? <span className="flex items-center gap-2"><Avatar name={name(row.assignee)} size="sm" />{name(row.assignee)}</span> : <span className="text-muted">{row.leaf ? '—' : ''}</span>}</td>
              <td className="border-t border-neutral-200 px-3 py-2"><span dir="ltr">{row.start ? formatDate(row.start) : '—'}</span></td>
              <td className="border-t border-neutral-200 px-3 py-2"><span dir="ltr">{row.end ? formatDate(row.end) : '—'}</span></td>
              <td className="border-t border-neutral-200 px-3 py-2"><span dir="ltr">{row.days ? formatNumber(row.days) : '—'}</span></td>
              <td className="border-t border-neutral-200 px-3 py-2"><ProgressCell projectId={projectId} row={row} editable={canUpdateProgress} /></td>
              <td className="border-t border-neutral-200 px-3 py-2">{row.status ? <Badge tone={STATUS_TONE[row.status]}>{t(`plan.status.${row.status}`)}</Badge> : null}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

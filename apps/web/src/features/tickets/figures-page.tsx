import type { FiguresDeskRef, TicketFiguresBlockDto, TicketFiguresDto } from '@arweqah-platform/shared';
import { BarChart3 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Combobox, DataTable, EmptyState, FormField, PageHeader, StatTile, TreeSelect, type Column } from '@/shared/ui';
import { useFigures, type FiguresChoice } from './api';
import { FiguresDownload } from './figures-download';
import { Ratings } from './figures-ratings';
import { useTicketColumns } from './tickets-columns';

function Tiles({ desk }: { desk: TicketFiguresBlockDto }) {
  const { t } = useTranslation('tickets');
  const hours = (v: number | null) => (v === null ? '—' : t('figures.hours', { count: v }));
  return (
    <section aria-label={t('figures.indicators')} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <StatTile label={t('figures.openNow')} value={desk.openNow} />
      <StatTile label={t('figures.incoming')} value={desk.incoming} hint={desk.personalCount > 0 ? t('figures.personalCount', { count: desk.personalCount }) : undefined} />
      <StatTile label={t('figures.avgFirstResponse')} value={hours(desk.avgFirstResponseHours)} />
      <StatTile label={t('figures.avgResolution')} value={hours(desk.avgResolutionHours)} />
      <StatTile label={t('figures.taskHours')} value={hours(Math.round((desk.taskMinutes / 60) * 10) / 10)} />
    </section>
  );
}

function Outcomes({ desk }: { desk: TicketFiguresBlockDto }) {
  const { t } = useTranslation('tickets');
  const items: [string, number][] = [
    [t('figures.confirmed'), desk.outcomes.confirmed],
    [t('figures.auto'), desk.outcomes.auto],
    [t('figures.notExecuted'), desk.outcomes.notExecuted],
    [t('figures.reopened'), desk.outcomes.reopened],
  ];
  return (
    <section aria-label={t('figures.outcomes')} className="flex flex-col gap-3">
      <h2 className="text-lg font-bold">{t('figures.outcomes')}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{items.map(([label, value]) => <StatTile key={label} label={label} value={value} />)}</div>
    </section>
  );
}

function Breakdowns({ figures, showDesk }: { figures: TicketFiguresBlockDto; showDesk: boolean }) {
  const { t, i18n } = useTranslation('tickets');
  const ar = i18n.language === 'ar';
  const desk = <R extends FiguresDeskRef>(): Column<R>[] => (showDesk ? [{ id: 'desk', header: t('columns.desk'), cell: (x) => (ar ? x.deskNameAr : x.deskNameEn) }] : []);
  const types: Column<TicketFiguresBlockDto['byType'][number]>[] = [
    ...desk(),
    { id: 'type', header: t('columns.type'), cell: (x) => (ar ? x.nameAr : x.nameEn) },
    { id: 'count', header: t('figures.count'), className: 'w-24', cell: (x) => <span dir="ltr">{x.count}</span> },
  ];
  const people: Column<TicketFiguresBlockDto['byAssignee'][number]>[] = [
    { id: 'name', header: t('columns.assignee'), cell: (x) => x.name ?? t('groups.unassigned') },
    ...desk(),
    { id: 'open', header: t('figures.open'), cell: (x) => <span dir="ltr">{x.open}</span> },
    { id: 'closed', header: t('figures.closed'), cell: (x) => <span dir="ltr">{x.closed}</span> },
    { id: 'response', header: t('figures.avgFirstResponse'), cell: (x) => (x.avgFirstResponseHours === null ? '—' : t('figures.hours', { count: x.avgFirstResponseHours })) },
  ];
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <DataTable caption={t('figures.byType')} title={t('figures.byType')} columns={types} rows={figures.byType} rowKey={(x) => x.typeId} view="table" />
      <DataTable caption={t('figures.byAssignee')} title={t('figures.byAssignee')} columns={people} rows={figures.byAssignee} rowKey={(x) => `${x.userId ?? 'none'}-${x.deskId}`} view="table" />
    </div>
  );
}

function Attention({ figures, showDesk }: { figures: TicketFiguresBlockDto; showDesk: boolean }) {
  const { t } = useTranslation('tickets');
  // The department column only helps when several departments are listed together.
  const columns = useTicketColumns('inbox').filter((c) => showDesk || c.id !== 'desk');
  return <DataTable caption={t('figures.attention')} title={t('figures.attention')} columns={columns} rows={figures.needsAttention} rowKey={(x) => x.id} empty={<span>{t('figures.attentionEmpty')}</span>} />;
}

const ALL = 'all';

/** The unit (a searchable tree) and, inside it, the person. */
function Choice({ data, choice, onChange }: { data: TicketFiguresDto; choice: FiguresChoice; onChange: (next: FiguresChoice) => void }) {
  const { t, i18n } = useTranslation('tickets');
  const ar = i18n.language === 'ar';
  const units = [{ id: ALL, parentId: null, label: t('figures.allDesks') }, ...data.desks.map((d) => ({ id: d.id, parentId: d.parentId, label: ar ? d.nameAr : d.nameEn }))];
  return (
    <div className="flex flex-col gap-3 sm:flex-row" data-tour="figures-choice">
      <div className="w-full sm:max-w-sm">
        <FormField label={t('figures.desk')}>
          {(p) => <TreeSelect label={t('figures.desk')} id={p.id} value={choice.deskId || ALL} onChange={(id) => onChange({ deskId: id === ALL ? '' : id, userId: '' })} items={units} />}
        </FormField>
      </div>
      <div className="w-full sm:max-w-sm">
        <FormField label={t('figures.person')}>
          {(p) => <Combobox label={t('figures.person')} id={p.id} value={choice.userId || null} onChange={(userId) => onChange({ ...choice, userId: userId ?? '' })} options={data.people.map((x) => ({ value: x.id, label: x.name }))} placeholder={t('figures.everyone')} clearable />}
        </FormField>
      </div>
    </div>
  );
}

/** The chosen person's tickets. */
function PersonTickets({ figures }: { figures: TicketFiguresBlockDto }) {
  const { t } = useTranslation('tickets');
  const columns = useTicketColumns('inbox');
  return <DataTable caption={t('figures.personTickets')} title={t('figures.personTickets')} columns={columns} rows={figures.personTickets} rowKey={(x) => x.id} empty={<span>{t('figures.personTicketsEmpty')}</span>} />;
}

/** The last 30 days of one department (or of all of them added up: then the lists say which department each row belongs to), of everyone or of one person. */
export function FiguresPage() {
  const { t } = useTranslation('tickets');
  const { t: tc } = useTranslation();
  const [choice, setChoice] = useState<FiguresChoice>({ deskId: '', userId: '' });
  const query = useFigures(choice);
  if (query.isError) return <Alert>{errorMessage(tc, query.error)}</Alert>;
  if (!query.data) return <p role="status" className="text-sm text-muted">{t('loading')}</p>;
  const { desks, figures, scope } = query.data;
  if (desks.length === 0) return <EmptyState icon={BarChart3} title={t('figures.none')} description={t('figures.noneHint')} />;
  return (
    <>
      <PageHeader title={t('figures.title')} description={t('figures.description', { days: query.data.windowDays })} actions={<FiguresDownload data={query.data} choice={choice} />} />
      <div className="flex flex-col gap-8">
        <Choice data={query.data} choice={choice} onChange={setChoice} />
        <section aria-label={t('figures.title')} className="flex flex-col gap-5">
          <Attention figures={figures} showDesk={scope === 'all'} />
          <Tiles desk={figures} />
          <Outcomes desk={figures} />
          <Ratings figures={figures} showDesk={scope === 'all'} />
          <Breakdowns figures={figures} showDesk={scope === 'all'} />
          {choice.userId && <PersonTickets figures={figures} />}
        </section>
      </div>
    </>
  );
}

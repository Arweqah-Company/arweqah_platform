import { ratingShare, type FiguresRatings, type TicketFiguresBlockDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { DataTable, StatTile, type Column } from '@/shared/ui';

const percent = (part: number, rated: number): string => {
  const share = ratingShare(part, rated);
  return share === null ? '—' : `${share}%`;
};

/** The five figures of a set of ratings as texts, in the order the tiles, tables and files show them. */
export const ratingCells = (r: FiguresRatings): string[] => [`${r.rated} / ${r.closed}`, r.average === null ? '—' : String(r.average), percent(r.positive, r.rated), percent(r.neutral, r.rated), percent(r.negative, r.rated)];

export const RATING_KEYS = ['rated', 'average', 'positive', 'neutral', 'negative'] as const;

function ratingColumns<R extends FiguresRatings>(t: (key: string) => string, name: Column<R>): Column<R>[] {
  return [name, ...RATING_KEYS.map((key, i): Column<R> => ({ id: key, header: t(`figures.ratings.${key}`), cell: (x) => <span dir="ltr">{ratingCells(x)[i]}</span> }))];
}

/** What the senders rated (FR-302): the shares are of the rated tickets only. */
export function Ratings({ figures, showDesk }: { figures: TicketFiguresBlockDto; showDesk: boolean }) {
  const { t, i18n } = useTranslation('tickets');
  const ar = i18n.language === 'ar';
  const cells = ratingCells(figures.ratings);
  const people = ratingColumns<TicketFiguresBlockDto['ratingsByAssignee'][number]>(t, { id: 'name', header: t('columns.assignee'), cell: (x) => x.name ?? t('groups.unassigned') });
  const desks = ratingColumns<TicketFiguresBlockDto['ratingsByDesk'][number]>(t, { id: 'desk', header: t('columns.desk'), cell: (x) => (ar ? x.deskNameAr : x.deskNameEn) });
  return (
    <section aria-label={t('figures.ratings.title')} className="flex flex-col gap-4" data-tour="figures-ratings">
      <h2 className="text-lg font-bold">{t('figures.ratings.title')}</h2>
      <p className="text-sm text-muted">{t('figures.ratings.hint')}</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">{RATING_KEYS.map((key, i) => <StatTile key={key} label={t(`figures.ratings.${key}`)} value={cells[i]} />)}</div>
      <DataTable caption={t('figures.ratings.byPerson')} title={t('figures.ratings.byPerson')} columns={people} rows={figures.ratingsByAssignee} rowKey={(x) => x.userId ?? 'none'} view="table" empty={<span>{t('figures.ratings.none')}</span>} />
      {showDesk && <DataTable caption={t('figures.ratings.byDesk')} title={t('figures.ratings.byDesk')} columns={desks} rows={figures.ratingsByDesk} rowKey={(x) => x.deskId} view="table" empty={<span>{t('figures.ratings.none')}</span>} />}
    </section>
  );
}

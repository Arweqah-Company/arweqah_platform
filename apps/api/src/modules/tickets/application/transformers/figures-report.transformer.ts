import { formatTicketNumber, ratingShare, type FiguresDeskRef, type FiguresRatings, type TicketFiguresDto, type TicketListItemDto } from '@arweqah-platform/shared';
import type { PdfSection } from '../../../../common/application/pdf-renderer';
import type { FiguresReportWords } from '../messages/figures-report.messages';

interface Report {
  dto: TicketFiguresDto;
  words: FiguresReportWords;
  ar: boolean;
  /** A chosen person adds their tickets. */
  person: boolean;
}

const amount = (v: number | null): string => (v === null ? '—' : String(v));
const percent = (part: number, rated: number): string => {
  const share = ratingShare(part, rated);
  return share === null ? '—' : `${share}%`;
};
const ratingCells = (r: FiguresRatings): string[] => [`${r.rated} / ${r.closed}`, amount(r.average), percent(r.positive, r.rated), percent(r.neutral, r.rated), percent(r.negative, r.rated)];
const tiles = (labels: string[], values: string[]) => labels.map((label, i) => ({ label, value: values[i] ?? '—' }));

function ticketTable({ words, ar }: Report, rows: TicketListItemDto[], empty: string) {
  const cells = rows.map((t) => [formatTicketNumber(t.number), t.title, ar ? t.typeNameAr : t.typeNameEn, t.assignee?.name ?? words.unassigned, words.status[t.status] ?? t.status, t.neededBy]);
  return { headers: words.ticketHeaders, widths: [1.4, 2.6, 1.8, 1.6, 1.3, 1.3], rows: cells, empty };
}

function ratingSections({ dto: { figures, scope }, words, ar }: Report): PdfSection[] {
  const table = (head: string, rows: string[][]) => ({ headers: [head, ...words.ratingNames], widths: [2.4, 1.3, 1, 1, 1, 1], rows, empty: words.noRatings });
  const people: PdfSection = { heading: words.byPerson, table: table(words.employee, figures.ratingsByAssignee.map((r) => [r.name ?? words.unassigned, ...ratingCells(r)])) };
  const desks: PdfSection = { heading: words.byDesk, table: table(words.desk, figures.ratingsByDesk.map((r) => [ar ? r.deskNameAr : r.deskNameEn, ...ratingCells(r)])) };
  const summary: PdfSection = { heading: words.ratings, note: words.ratingsHint, tiles: tiles(words.ratingNames, ratingCells(figures.ratings)) };
  return scope === 'all' ? [summary, people, desks] : [summary, people];
}

function breakdowns({ dto: { figures, scope }, words, ar }: Report): PdfSection[] {
  const all = scope === 'all';
  const desk = (row: FiguresDeskRef): string[] => (all ? [ar ? row.deskNameAr : row.deskNameEn] : []);
  const head = all ? [words.desk] : [];
  return [
    { heading: words.byType, table: { headers: [...head, words.type, words.count], rows: figures.byType.map((r) => [...desk(r), ar ? r.nameAr : r.nameEn, String(r.count)]), empty: words.none } },
    {
      heading: words.byAssignee,
      table: {
        headers: [words.employee, ...head, words.open, words.closed, words.firstResponse],
        rows: figures.byAssignee.map((r) => [r.name ?? words.unassigned, ...desk(r), String(r.open), String(r.closed), amount(r.avgFirstResponseHours)]),
        empty: words.none,
      },
    },
  ];
}

/** The parts of the figures report, in the order of the figures page (FR-302). */
export function figuresSections(report: Report): PdfSection[] {
  const { dto: { figures }, words } = report;
  const { outcomes } = figures;
  const indicators = [words.openNow, words.incoming, words.firstResponse, words.resolution, words.hours];
  const hours = Math.round((figures.taskMinutes / 60) * 10) / 10;
  const person: PdfSection = { heading: words.personTickets, table: ticketTable(report, figures.personTickets, words.personTicketsEmpty) };
  return [
    { heading: words.attention, table: ticketTable(report, figures.needsAttention, words.attentionEmpty) },
    { heading: words.indicators, tiles: tiles(indicators, [String(figures.openNow), String(figures.incoming), amount(figures.avgFirstResponseHours), amount(figures.avgResolutionHours), String(hours)]) },
    { heading: words.outcomes, tiles: tiles(words.outcomeNames, [outcomes.confirmed, outcomes.auto, outcomes.notExecuted, outcomes.reopened].map(String)) },
    ...ratingSections(report),
    ...breakdowns(report),
    ...(report.person ? [person] : []),
  ];
}

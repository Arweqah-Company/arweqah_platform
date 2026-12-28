import type { FiguresRatings } from '@arweqah-platform/shared';
import type { RatingRow } from '../types/ticket.types';

type Sums = Pick<RatingRow, 'closed' | 'rated' | 'stars' | 'positive' | 'neutral' | 'negative'>;

const NOTHING: Sums = { closed: 0, rated: 0, stars: 0, positive: 0, neutral: 0, negative: 0 };

const add = (a: Sums, b: Sums): Sums => ({ closed: a.closed + b.closed, rated: a.rated + b.rated, stars: a.stars + b.stars, positive: a.positive + b.positive, neutral: a.neutral + b.neutral, negative: a.negative + b.negative });

/** The rows added up into one figure; the average has one decimal and is null when nothing was rated (FR-302). */
export function totalRatings(rows: Sums[]): FiguresRatings {
  const { stars, ...sum } = rows.reduce(add, NOTHING);
  return { closed: sum.closed, rated: sum.rated, positive: sum.positive, neutral: sum.neutral, negative: sum.negative, average: sum.rated ? Math.round((stars / sum.rated) * 10) / 10 : null };
}

/** The rows of each group added up, the most rated first. */
export function groupRatings<K extends string>(rows: RatingRow[], keyOf: (row: RatingRow) => K): { row: RatingRow; ratings: FiguresRatings }[] {
  const groups = new Map<K, RatingRow[]>();
  for (const row of rows) groups.set(keyOf(row), [...(groups.get(keyOf(row)) ?? []), row]);
  return [...groups.values()].map((group) => ({ row: group[0]!, ratings: totalRatings(group) })).sort((a, b) => b.ratings.rated - a.ratings.rated || b.ratings.closed - a.ratings.closed);
}

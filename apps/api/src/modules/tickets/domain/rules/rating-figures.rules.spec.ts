import { ratingShare } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import type { RatingRow } from '../types/ticket.types';
import { groupRatings, totalRatings } from './rating-figures.rules';

const row = (over: Partial<RatingRow>): RatingRow => ({ deskId: 'd', userId: 'u', name: 'n', closed: 0, rated: 0, stars: 0, positive: 0, neutral: 0, negative: 0, ...over });

describe('Sender ratings in the figures (FR-302)', () => {
  it('takes the shares from the rated tickets only: 3 rated of 10 closed', () => {
    const total = totalRatings([row({ closed: 10, rated: 3, stars: 9, positive: 2, negative: 1 })]);
    expect(total).toEqual({ closed: 10, rated: 3, average: 3, positive: 2, neutral: 0, negative: 1 });
    expect(ratingShare(total.negative, total.rated)).toBe(33);
    expect(ratingShare(total.positive, total.rated)).toBe(67);
  });

  it('has no average and no share when nothing was rated', () => {
    expect(totalRatings([row({ closed: 4 })]).average).toBeNull();
    expect(ratingShare(0, 0)).toBeNull();
  });

  it('adds one person up across desks', () => {
    const groups = groupRatings([row({ closed: 1, rated: 1, stars: 5, positive: 1 }), row({ deskId: 'e', closed: 1, rated: 1, stars: 2, negative: 1 }), row({ userId: 'v', closed: 1 })], (r) => r.userId ?? '');
    expect(groups.map((g) => [g.row.userId, g.ratings.rated, g.ratings.average])).toEqual([['u', 2, 3.5], ['v', 0, null]]);
  });
});

import { ratingShare, type TicketFiguresDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { ratingCells } from './figures-ratings';

const ratings = { closed: 10, rated: 3, average: 3, positive: 2, neutral: 0, negative: 1 } satisfies TicketFiguresDto['figures']['ratings'];

describe('Sender ratings on the figures page (FR-302)', () => {
  it('shows the rated of the closed and takes every share from the rated ones only', () => {
    expect(ratingCells(ratings)).toEqual(['3 / 10', '3', '67%', '0%', '33%']);
    expect(ratingShare(1, 3)).toBe(33);
  });

  it('shows a dash, not zero, when nothing was rated', () => {
    expect(ratingCells({ closed: 4, rated: 0, average: null, positive: 0, neutral: 0, negative: 0 })).toEqual(['0 / 4', '—', '—', '—', '—']);
  });
});

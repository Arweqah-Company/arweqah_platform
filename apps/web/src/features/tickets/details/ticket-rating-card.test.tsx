import type { TicketDto } from '@arweqah-platform/shared';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TicketRatingCard } from './ticket-rating-card';

const ticket = (rating: TicketDto['rating']) => ({ id: 't1', rating } as unknown as TicketDto);

describe('The rating card of a closed ticket (FR-251)', () => {
  it('shows the stars, whom they are for and that person’s average', () => {
    render(<TicketRatingCard ticket={ticket({ stars: 4, ratedUser: { id: 'u1', name: 'منى خالد' }, average: 3.5, count: 2 })} />);
    expect(screen.getByRole('img', { name: '4 من 5 نجوم' })).toBeInTheDocument();
    expect(screen.getByText('للمسؤول: منى خالد')).toBeInTheDocument();
    expect(screen.getByText(/3.5 من 5 \(2 تذكرة مقيَّمة\)/)).toBeInTheDocument();
  });

  it('says the stars are for the department when no one person took the ticket', () => {
    render(<TicketRatingCard ticket={ticket({ stars: 2, ratedUser: null, average: 2, count: 1 })} />);
    expect(screen.getByText(/للجهة/)).toBeInTheDocument();
  });

  it('renders nothing when there is no rating', () => {
    const { container } = render(<TicketRatingCard ticket={ticket(null)} />);
    expect(container).toBeEmptyDOMElement();
  });
});

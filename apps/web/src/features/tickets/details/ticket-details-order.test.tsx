import type { TicketDto } from '@arweqah-platform/shared';
import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { me, server } from '../../../../test/msw';
import { renderRoute } from '../../../../test/render';
import { TicketDetailsPage } from './ticket-details-page';

describe('The ticket page puts the history last (FR-254)', () => {
  it('shows the conversation and the reply box above the history', async () => {
    const ticket = { id: 't1', number: 7, title: 'طلب', status: 'open', closeReason: null, details: '', handlers: [], sender: { id: 'u1', name: 'س' }, assignee: null, relations: ['sender'], abilities: { reply: true }, events: [], rating: null, archived: false } as unknown as TicketDto;
    server.use(http.get('*/api/me', () => HttpResponse.json(me([{ key: 'tickets.reply', scope: 'all' as const }]))), http.get('*/api/tickets/t1', () => HttpResponse.json(ticket)));
    renderRoute([{ path: '/tickets/:id', element: <TicketDetailsPage /> }], '/tickets/t1');
    const conversation = await screen.findByRole('region', { name: 'المحادثة والردود' });
    const history = await screen.findByRole('button', { name: 'عرض السجل' });
    expect(conversation.compareDocumentPosition(history) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const box = await screen.findByRole('textbox', { name: 'ردّك' });
    expect(box.compareDocumentPosition(history) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

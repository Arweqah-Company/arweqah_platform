import type { TicketDto } from '@arweqah-platform/shared';
import { fireEvent, screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { me, server } from '../../../../test/msw';
import { renderRoute } from '../../../../test/render';
import { TicketDetailsPage } from './ticket-details-page';

const open = () => {
    const ticket = { id: 't1', number: 7, title: 'طلب', status: 'open', closeReason: null, details: '', handlers: [], sender: { id: 'u1', name: 'س' }, assignee: null, relations: ['sender'], abilities: { reply: true }, events: [], rating: null, archived: false, requester: { kind: 'person', nameAr: 'س', nameEn: 'S' }, urgentReason: null, fieldValues: [] } as unknown as TicketDto;
    server.use(http.get('*/api/me', () => HttpResponse.json(me([{ key: 'tickets.reply', scope: 'all' as const }]))), http.get('*/api/tickets/t1', () => HttpResponse.json(ticket)));
    renderRoute([{ path: '/tickets/:id', element: <TicketDetailsPage /> }], '/tickets/t1');
};

describe('The ticket page: the card beside the tabs (FR-303)', () => {
  it('opens on the conversation, hides the tasks tab from who may not see it, and keeps the log in its own tab', async () => {
    open();
    const conversation = await screen.findByRole('region', { name: 'المحادثة والردود' });
    const box = await screen.findByRole('textbox', { name: 'ردّك' });
    expect(conversation.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const tabs = within(screen.getByRole('tablist', { name: 'أقسام التذكرة' })).getAllByRole('tab');
    expect(tabs.map((x) => x.textContent)).toEqual(['التعليقات', 'السجل']);
    fireEvent.click(tabs[1]!);
    expect(await screen.findByRole('region', { name: 'سجل التذكرة' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'ردّك' })).not.toBeInTheDocument();
  });
});

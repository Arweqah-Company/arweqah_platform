import type { TicketDto, TicketEventDto } from '@arweqah-platform/shared';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../../../test/msw';
import { renderPage } from '../../../../test/render';
import { TicketHistory } from './ticket-history';
import { TicketTimeline } from './ticket-timeline';

const event = (over: Partial<TicketEventDto>): TicketEventDto => ({ id: 'e', type: 'created', actor: { id: 'u1', name: 'ساره مجدى' }, body: null, parentId: null, replyTo: null, mentions: [], attachments: [], createdAt: '2026-11-17T19:00:00.000Z', isEdited: false, mayEdit: false, mayDelete: false, isDeleted: false, actorPhotoUrl: null, reactions: [], ...over });
const ticket = (events: TicketEventDto[]): TicketDto => ({ id: 't1', number: 12, title: 'طلب جهاز', abilities: { reply: true }, events } as unknown as TicketDto);

const steps = [
  event({ id: 'e1' }),
  event({ id: 'e2', type: 'reassigned', replyTo: { id: 'u2', name: 'أحمد الزهراني' } }),
  event({ id: 'e3', type: 'close_declined', body: 'ررر' }),
  event({ id: 'e4', type: 'closed_not_executed', body: 'يي' }),
  event({ id: 'e5', type: 'reopened', body: 'نت' }),
  event({ id: 'e6', type: 'reply', body: 'جاري العمل' }),
];

describe('Ticket history as a table (FR-160)', () => {
  it('counts every step and comment and shows them in a table', () => {
    renderPage(<TicketHistory ticket={ticket(steps)} />);
    expect(screen.getByText('عدد الخطوات: 6')).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('draws a numbered row per step with who, the event and its details: the person a ticket was handed to, and the message that came with a decline, a closing and a reopening', async () => {
    renderPage(<TicketHistory ticket={ticket(steps)} />);
    const rows = within(await screen.findByRole('table')).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(6);
    expect(within(rows[1]!).getByText('أعاد إسناد التذكرة')).toBeInTheDocument();
    expect(within(rows[1]!).getByText('إلى أحمد الزهراني')).toBeInTheDocument();
    expect(within(rows[2]!).getByText('رفض المرسل الإغلاق')).toBeInTheDocument();
    expect(within(rows[2]!).getByText('ررر')).toBeInTheDocument();
    expect(within(rows[3]!).getByText('أُغلقت دون تنفيذ')).toBeInTheDocument();
    expect(within(rows[4]!).getByText('أُعيد فتحها')).toBeInTheDocument();
    expect(within(rows[4]!).getByText('نت')).toBeInTheDocument();
    expect(within(rows[1]!).getByText('ساره مجدى')).toBeInTheDocument();
  });

  it('lists comments, uploaded files and, for who sees them, the added tasks, in the order they happened (FR-305)', async () => {
    server.use(http.get('*/tickets/t1/tasks', () => HttpResponse.json({ items: [{ id: 'k1', number: 'TSK-000007', title: 'تجهيز الجهاز', assignee: { id: 'u2', name: 'أحمد الزهراني' }, canOpen: true, createdAt: '2026-11-18T08:00:00.000Z', createdBy: { id: 'u3', name: 'مدير الوحدة' } }], totalMinutes: 0, openCount: 1 })));
    const file = { fileId: 'f1', originalName: 'screen.png', contentType: 'image/png', size: 10 };
    const events = [event({ id: 'e1' }), event({ id: 'e2', type: 'reply', body: 'جاري العمل' }), event({ id: 'e3', type: 'reply', attachments: [file], createdAt: '2026-11-19T08:00:00.000Z' })];
    renderPage(<TicketHistory ticket={{ ...ticket(events), abilities: { viewTasks: true } } as unknown as TicketDto} />);
    const table = await screen.findByRole('table');
    expect(await within(table).findByText('أُضيفت مهمة')).toBeInTheDocument();
    const rows = within(table).getAllByRole('row').slice(1);
    expect(within(rows[1]!).getByText('تعليق')).toBeInTheDocument();
    expect(within(rows[2]!).getByText('مدير الوحدة')).toBeInTheDocument();
    expect(within(rows[2]!).getByRole('link', { name: /تجهيز الجهاز/ })).toBeInTheDocument();
    expect(within(rows[3]!).getByText('رفع ملفات')).toBeInTheDocument();
    expect(within(rows[3]!).getByText('screen.png')).toBeInTheDocument();
  });

  it('keeps the steps out of the conversation: the timeline shows the replies only', async () => {
    renderPage(<TicketTimeline ticket={ticket(steps)} />);
    expect(await screen.findByText('جاري العمل')).toBeInTheDocument();
    for (const text of ['أعاد إسناد التذكرة', 'رفض المرسل الإغلاق', 'أُغلقت دون تنفيذ', 'أُعيد فتحها']) expect(screen.queryByText(text)).not.toBeInTheDocument();
  });
});

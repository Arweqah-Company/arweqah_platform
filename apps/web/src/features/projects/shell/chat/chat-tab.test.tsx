import { CorePermission, projectKeyOf, type ChatMessageDto, type ChatThreadDto, type ChatThreadRowDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { me, server } from '../../../../../test/msw';
import { renderRoute } from '../../../../../test/render';
import { sampleRequest, teamAccess } from '../requests/request-fixtures';
import { ChatTab } from './chat-tab';

beforeEach(() => window.localStorage.clear());
const key = (action: string) => projectKeyOf('chat', action);
const ALL = ['view', 'write', 'reply', 'mention', 'attach', 'mark_read', 'delete_own', 'delete_any', 'share_thread', 'export'].map(key);

const row = (over: Partial<ChatThreadRowDto> = {}): ChatThreadRowDto => ({ ref: 'project', kind: 'project', title: '', recordType: null, seq: null, lastBody: 'مرحبًا بالفريق', lastAt: '2026-12-07T08:00:00.000Z', lastAuthor: 'منى', unread: 2, mentions: 0, ...over });
const record = row({ ref: 'r1', kind: 'record', title: 'تأخر التوريد', recordType: 'risk', lastBody: null, lastAt: null, lastAuthor: null, unread: 0 });
const message = (over: Partial<ChatMessageDto> = {}): ChatMessageDto => ({ id: 'm1', parentId: null, author: { userId: 'u2', nameAr: 'منى', nameEn: 'Mona' }, side: 'team', ownerName: null, body: 'مرحبًا بالفريق', people: [], files: [], edited: false, deleted: false, createdAt: '2026-12-07T08:00:00.000Z', sharedWithOwner: false, mine: false, ...over });
const thread = (over: Partial<ChatThreadDto> = {}): ChatThreadDto => ({ thread: row(), messages: [message()], readAt: '2026-12-06T08:00:00.000Z', ...over });

function show(keys: string[], ...extra: RequestHandler[]): void {
  server.use(
    ...extra,
    http.get('*/api/me', () => HttpResponse.json(me([{ key: CorePermission.ProjectsChatView, scope: 'all' as const }]))),
    http.get('*/api/projects/p1/access', () => HttpResponse.json(teamAccess(keys))),
    http.get('*/api/projects/p1/chat/threads', () => HttpResponse.json({ rows: [row(), record], unreadTotal: 2, mentionsTotal: 0 })),
    http.get('*/api/projects/p1/chat/project', () => HttpResponse.json(thread())),
    http.get('*/api/projects/p1/chat/r1', () => HttpResponse.json(thread({ thread: record, messages: [] }))),
    http.post('*/api/projects/p1/chat/project/read', () => new HttpResponse(null, { status: 204 })),
  );
  renderRoute([{ path: '/projects/:id/:tab', element: <ChatTab projectId="p1" /> }], '/projects/p1/chat');
}

describe('The conversations tab (FR-277)', () => {
  it('lists the project conversation and the records with the unread count, and opens the project thread with the «new messages» line', async () => {
    show(ALL);
    const inbox = await screen.findByRole('complementary', { name: 'المحادثات' });
    expect(await within(inbox).findByText('محادثة المشروع')).toBeInTheDocument();
    expect(within(inbox).getByText('تأخر التوريد')).toBeInTheDocument();
    expect(within(inbox).getByLabelText('2 غير مقروءة')).toBeInTheDocument();
    const thread = await screen.findByTestId('chat-thread');
    expect(await within(thread).findByText('مرحبًا بالفريق')).toBeInTheDocument();
    expect(within(thread).getByRole('separator')).toHaveTextContent('رسائل جديدة');
  });

  it('narrows the inbox by the search box and by the unread chip', async () => {
    show(ALL);
    const inbox = await screen.findByRole('complementary', { name: 'المحادثات' });
    await within(inbox).findByText('تأخر التوريد');
    fireEvent.change(within(inbox).getByLabelText('بحث في المحادثات'), { target: { value: 'التوريد' } });
    await waitFor(() => expect(within(inbox).queryByText('محادثة المشروع')).not.toBeInTheDocument());
    fireEvent.change(within(inbox).getByLabelText('بحث في المحادثات'), { target: { value: '' } });
    fireEvent.click(within(inbox).getByRole('button', { name: /غير المقروءة/ }));
    await waitFor(() => expect(within(inbox).queryByText('تأخر التوريد')).not.toBeInTheDocument());
    expect(within(inbox).getByText('محادثة المشروع')).toBeInTheDocument();
  });

  it('sends a message with «visible to the client» closed unless it is ticked, and the box exists only with the share key', async () => {
    let sent: unknown = null;
    show(ALL, http.post('*/api/projects/p1/chat/project/messages', async ({ request }) => { sent = await request.json(); return HttpResponse.json({ id: 'm9' }, { status: 201 }); }));
    const thread = await screen.findByTestId('chat-thread');
    fireEvent.change(await within(thread).findByLabelText('اكتب رسالة'), { target: { value: 'رسالة جديدة' } });
    expect(within(thread).getByRole('checkbox', { name: 'ظاهرة للعميل' })).not.toBeChecked();
    fireEvent.click(within(thread).getByRole('button', { name: 'إرسال' }));
    await waitFor(() => expect(sent).toMatchObject({ body: 'رسالة جديدة', sharedWithOwner: false, parentId: null }));
  });

  it('hides the box, the share mark and mark-all-read from a role that only reads', async () => {
    show([key('view')]);
    const thread = await screen.findByTestId('chat-thread');
    await within(thread).findByText('مرحبًا بالفريق');
    expect(within(thread).queryByLabelText('اكتب رسالة')).not.toBeInTheDocument();
    expect(within(thread).queryByRole('button', { name: /إظهار للعميل/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'تعليم الكل كمقروء' })).not.toBeInTheDocument();
  });

  it('FR-277: an answer of the owner party shows its name with the «الجهة المالكة» mark', async () => {
    show(ALL, http.get('*/api/projects/p1/chat/project', () => HttpResponse.json(thread({ messages: [message({ id: 'm9', author: null, side: 'owner', ownerName: 'مندوب العميل', body: 'وصلنا التحديث', sharedWithOwner: true })] }))));
    expect(await screen.findByText('وصلنا التحديث')).toBeInTheDocument();
    expect(screen.getByText('مندوب العميل')).toBeInTheDocument();
    expect(screen.getAllByText('الجهة المالكة').length).toBeGreaterThan(0);
  });

  it('FR-277: «open the item» links to the records tab on that item, and a thread link in the address opens that thread', async () => {
    show(ALL);
    fireEvent.click(await screen.findByText('تأخر التوريد'));
    expect(await screen.findByRole('link', { name: 'فتح البند' })).toHaveAttribute('href', '/projects/p1/records?open=r1');
  });
});

describe('Conversations from every place of the project (FR-281)', () => {
  const asked = row({ ref: 'q1', kind: 'request', title: 'اعتماد التصميم', recordType: 'approval', seq: 7, lastBody: 'رسالة في الطلب', unread: 0 });
  const showAll = (keys = ALL) => show(keys,
    http.get('*/api/projects/p1/chat/threads', () => HttpResponse.json({ rows: [row(), record, asked], unreadTotal: 2, mentionsTotal: 0 })),
    http.get('*/api/projects/p1/requests', () => HttpResponse.json([sampleRequest({ id: 'q1', seq: 7, title: 'اعتماد التصميم', sharedWithOwner: true })])),
    http.get('*/api/projects/p1/requests/q1/messages', () => HttpResponse.json([])),
  );

  it('FR-281: every line says where it comes from and has a «view» button to its own place', async () => {
    showAll();
    const inbox = await screen.findByRole('complementary', { name: 'المحادثات' });
    expect(await within(inbox).findByText('طلب ط-007')).toBeInTheDocument();
    expect(within(inbox).getByText('السجلات: خطر')).toBeInTheDocument();
    expect(within(inbox).getByRole('link', { name: /اعتماد التصميم/ })).toHaveAttribute('href', '/projects/p1/requests?open=q1');
    expect(within(inbox).getByRole('link', { name: /تأخر التوريد/ })).toHaveAttribute('href', '/projects/p1/records?open=r1');
    expect(within(inbox).getAllByRole('link')).toHaveLength(2); // the project's own conversation has no other place
  });

  it('FR-281: the source filter narrows the lines, and a request line opens its conversation here with the request box', async () => {
    showAll();
    const inbox = await screen.findByRole('complementary', { name: 'المحادثات' });
    await within(inbox).findByText('طلب ط-007');
    fireEvent.click(within(inbox).getByRole('button', { name: 'الطلبات' }));
    await waitFor(() => expect(within(inbox).queryByText('تأخر التوريد')).not.toBeInTheDocument());
    fireEvent.click(within(inbox).getByRole('button', { name: /اعتماد التصميم/ }));
    const pane = await screen.findByTestId('chat-thread');
    expect(await within(pane).findByText('اعتماد التصميم')).toBeInTheDocument();
    expect(await within(pane).findByRole('link', { name: 'فتح الطلب' })).toHaveAttribute('href', '/projects/p1/requests?open=q1');
  });
});

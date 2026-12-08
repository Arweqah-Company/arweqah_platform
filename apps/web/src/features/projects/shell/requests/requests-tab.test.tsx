import { projectKeyOf, type ProjectRequestDto, type ProjectRequestMessageDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { sampleRequest, showRequestsTab } from './request-fixtures';

beforeEach(() => window.localStorage.clear());

const key = (action: string) => projectKeyOf('requests', action);
const request = (over: Partial<ProjectRequestDto> = {}) => sampleRequest({ title: 'اعتماد التصميم', description: 'نرجو الاعتماد', ...over });

function open(rows: ProjectRequestDto[], keys: string[]) {
  const calls: string[] = [];
  showRequestsTab(rows, keys, http.post('*/api/projects/p1/requests/r1/advance', ({ request: r }) => { calls.push(`POST ${new URL(r.url).pathname}`); return new HttpResponse(null, { status: 204 }); }));
  return { calls };
}

describe('The requests tab (FR-267)', () => {
  it('shows the four board columns with the request in «in progress», the count and the new-request button for a role that may create', async () => {
    open([request(), request({ id: 'r2', seq: 2, type: 'info', step: 3, holder: null, title: 'سؤال عن المتطلبات' })], [key('view'), key('create')]);
    expect(await screen.findByText('اعتماد التصميم')).toBeInTheDocument();
    expect(screen.getByText('2 من 2 طلبًا')).toBeInTheDocument();
    for (const name of ['جديد', 'قيد التنفيذ', 'بانتظار الاعتماد أو التأكيد', 'مكتمل']) expect(screen.getByRole('region', { name })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'قيد التنفيذ' })).getByText('اعتماد التصميم')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'مكتمل' })).getByText('سؤال عن المتطلبات')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /طلب جديد/ })).toBeInTheDocument();
  });

  it('the action log has a «View» button that opens a window with the latest five entries and «show more» for the rest', async () => {
    const actions: ProjectRequestDto['actions'] = Array.from({ length: 12 }, (_, i) => ({ id: `a${i}`, action: 'created' as const, params: {}, side: 'team' as const, actor: { userId: 'u1', nameAr: 'نورة', nameEn: 'Noura' }, at: `2026-12-01T08:${String(i).padStart(2, '0')}:00.000Z` }));
    open([request({ actions })], [key('view')]);
    fireEvent.click(await screen.findByText('اعتماد التصميم'));
    const log = within(await screen.findByRole('dialog')).getByRole('region', { name: 'سجل الإجراءات' });
    expect(within(log).queryAllByRole('listitem')).toHaveLength(0);
    fireEvent.click(within(log).getByRole('button', { name: 'عرض' }));
    const all = (await screen.findAllByRole('dialog')).at(-1)!;
    expect(within(all).getAllByRole('listitem')).toHaveLength(5);
    fireEvent.click(within(all).getByRole('button', { name: /عرض المزيد \(7\)/ }));
    expect(within(all).getAllByRole('listitem')).toHaveLength(10);
  });

  it('hides «new request» from a role without the create key', async () => {
    open([request()], [key('view')]);
    await screen.findByText('اعتماد التصميم');
    expect(screen.queryByRole('button', { name: /طلب جديد/ })).not.toBeInTheDocument();
  });

  it('search narrows the list and the counter follows', async () => {
    open([request(), request({ id: 'r2', seq: 2, title: 'ملف التسليم' })], [key('view')]);
    await screen.findByText('ملف التسليم');
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'تسليم' } });
    await waitFor(() => expect(screen.getByText('1 من 2 طلبًا')).toBeInTheDocument());
    expect(screen.queryByText('اعتماد التصميم')).not.toBeInTheDocument();
  });

  it('opens a request with its steps and log, and the move button calls the advance route only for a role that holds the key', async () => {
    const { calls } = open([request()], [key('view'), key('advance')]);
    fireEvent.click(await screen.findByText('اعتماد التصميم'));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('ط-001 · اعتماد التصميم')).toBeInTheDocument();
    expect(within(dialog).getByRole('list', { name: 'خطوات الطلب' })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'عرض' }));
    expect(within((await screen.findAllByRole('dialog')).at(-1)!).getByText('أُنشئ الطلب')).toBeInTheDocument();
    fireEvent.keyDown((await screen.findAllByRole('dialog')).at(-1)!, { key: 'Escape' });
    await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(1));
    expect(within(dialog).queryByRole('button', { name: 'حذف' })).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /نقل إلى «الاعتماد»/ }));
    await waitFor(() => expect(calls).toEqual(['POST /api/projects/p1/requests/r1/advance']));
  });

  it('an owner-held approval offers record-accept and record-reject, and a rejection asks for a reason', async () => {
    const sent: unknown[] = [];
    showRequestsTab([request({ step: 1, holder: 'owner' })], [key('view'), key('record_owner_reply')], http.post('*/api/projects/p1/requests/r1/respond', async ({ request: r }) => { sent.push(await r.json()); return new HttpResponse(null, { status: 204 }); }));
    fireEvent.click(await screen.findByText('اعتماد التصميم'));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: /تسجيل موافقة الجهة/ })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /تسجيل رفض الجهة/ }));
    const ask = (await screen.findAllByRole('dialog')).at(-1)!;
    const confirm = within(ask).getAllByRole('button', { name: 'تسجيل رفض الجهة' }).at(-1)!;
    expect(confirm).toBeEnabled(); // never switched off: pressing it says what is missing
    fireEvent.click(confirm);
    expect(await within(ask).findByLabelText(/^سبب الرفض/)).toHaveAccessibleDescription('هذا الحقل مطلوب.');
    expect(sent).toHaveLength(0);
    fireEvent.change(within(ask).getByLabelText(/^سبب الرفض/), { target: { value: 'لا يناسبنا' } });
    fireEvent.click(confirm);
    await waitFor(() => expect(sent).toEqual([expect.objectContaining({ decision: 'reject', note: 'لا يناسبنا' })]));
  });
});

const infoRequest = (over: Partial<ProjectRequestDto> = {}) => sampleRequest({ type: 'info', title: 'سؤال للجهة', holder: 'owner', actions: [], createdBy: null, ...over });
const message = (id: string, over: Partial<ProjectRequestMessageDto> = {}): ProjectRequestMessageDto => ({ id, parentId: null, author: { userId: 'u1', nameAr: 'نورة', nameEn: 'Noura' }, side: 'team', recordedBy: null, body: `نص ${id}`, edited: false, deleted: false, createdAt: new Date().toISOString(), files: [], likes: 0, liked: false, mine: true, ...over });

function openChat(rows: ProjectRequestDto[], messages: ProjectRequestMessageDto[], keys: string[]) {
  const calls: string[] = [];
  showRequestsTab(
    rows,
    keys,
    http.get('*/api/projects/p1/requests/r1/messages', () => HttpResponse.json(messages)),
    http.post('*/api/projects/p1/requests/r1/messages', async ({ request: r }) => { calls.push(`POST ${JSON.stringify(await r.json())}`); return HttpResponse.json({ id: 'new' }, { status: 201 }); }),
    http.delete('*/api/projects/p1/requests/r1/messages/:id', ({ params }) => { calls.push(`DELETE ${String(params.id)}`); return new HttpResponse(null, { status: 204 }); }),
  );
  return { calls };
}

const view = projectKeyOf('requests', 'view');
const chat = (a: string) => projectKeyOf('chat', a);

describe('The conversation inside a request (FR-268)', () => {
  it('shows threads with the replies under their first message, a deleted one as a grey line, and the count', async () => {
    openChat([infoRequest()], [message('a'), message('b', { parentId: 'a' }), message('c', { deleted: true }), message('d', { parentId: 'c' })], [view, chat('view'), chat('write')]);
    fireEvent.click(await screen.findByText('سؤال للجهة'));
    const box = await screen.findByRole('region', { name: 'المحادثة' });
    expect(await within(box).findByText('نص a')).toBeInTheDocument();
    expect(within(box).getByText('نص b')).toBeInTheDocument();
    expect(within(box).getByText('تم حذف هذه الرسالة')).toBeInTheDocument();
    expect(within(box).getByText('نص d')).toBeInTheDocument();
    expect(within(box).getByText('المحادثة مع الجهة (3)')).toBeInTheDocument();
  });

  it('writes a message and a reply with the parent id; send is off while empty', async () => {
    const { calls } = openChat([infoRequest()], [message('a', { mine: false })], [view, chat('view'), chat('write'), chat('reply')]);
    fireEvent.click(await screen.findByText('سؤال للجهة'));
    const box = await screen.findByRole('region', { name: 'المحادثة' });
    await within(box).findByText('نص a');
    const send = within(box).getByRole('button', { name: 'إرسال' });
    expect(send).toBeDisabled();
    fireEvent.change(within(box).getByLabelText('نص الرسالة'), { target: { value: 'مرحبًا' } });
    fireEvent.click(send);
    await waitFor(() => expect(calls).toEqual(['POST {"body":"مرحبًا","parentId":null,"fileIds":[],"onBehalf":false}']));
    fireEvent.click(within(box).getByRole('button', { name: 'رد' }));
    fireEvent.change(within(box).getByLabelText('نص الرسالة'), { target: { value: 'جواب' } });
    fireEvent.click(within(box).getByRole('button', { name: 'إرسال' }));
    await waitFor(() => expect(calls[1]).toBe('POST {"body":"جواب","parentId":"a","fileIds":[],"onBehalf":false}'));
  });

  it('delete shows only with the key of that message (own / any), and the box is missing without the write key', async () => {
    const { calls } = openChat([infoRequest()], [message('a'), message('b', { mine: false })], [view, chat('view'), chat('delete_own')]);
    fireEvent.click(await screen.findByText('سؤال للجهة'));
    const box = await screen.findByRole('region', { name: 'المحادثة' });
    await within(box).findByText('نص a');
    expect(within(box).getAllByRole('button', { name: 'حذف' })).toHaveLength(1);
    expect(within(box).queryByLabelText('نص الرسالة')).not.toBeInTheDocument();
    fireEvent.click(within(box).getByRole('button', { name: 'حذف' }));
    await waitFor(() => expect(calls).toEqual(['DELETE a']));
  });

  it('a team request not shared with the owner party has no conversation', async () => {
    openChat([infoRequest({ sharedWithOwner: false })], [], [view, chat('view'), chat('write')]);
    fireEvent.click(await screen.findByText('سؤال للجهة'));
    await screen.findByRole('dialog');
    expect(screen.queryByRole('region', { name: 'المحادثة' })).not.toBeInTheDocument();
  });
});

describe('Recording the owner party\'s answer for it (FR-267)', () => {
  it('the owner-held request shows the hint, and the record dialog needs how it arrived and sends it with the decision', async () => {
    const calls: string[] = [];
    showRequestsTab([infoRequest({ type: 'approval' })], [key('view'), key('record_owner_reply')], http.get('*/api/projects/p1/requests/r1/messages', () => HttpResponse.json([])), http.post('*/api/projects/p1/requests/r1/respond', async ({ request: r }) => { calls.push(`POST ${JSON.stringify(await r.json())}`); return new HttpResponse(null, { status: 204 }); }));
    fireEvent.click(await screen.findByText('سؤال للجهة'));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('الطلب عند الجهة المالكة الآن', { exact: false })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /تسجيل موافقة الجهة/ }));
    const ask = (await screen.findAllByRole('dialog')).at(-1)!;
    expect(within(ask).getByText('كيف وصلكم الرد', { exact: false })).toBeInTheDocument();
    fireEvent.click(within(ask).getAllByRole('button', { name: 'تسجيل موافقة الجهة' }).at(-1)!);
    await waitFor(() => expect(calls).toEqual(['POST {"decision":"accept","via":"phone","note":""}']));
  });

  it('without the key there is neither the hint nor the on-behalf switch', async () => {
    openChat([infoRequest()], [], [key('view'), chat('view'), chat('write')]);
    fireEvent.click(await screen.findByText('سؤال للجهة'));
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('region', { name: 'المحادثة' });
    expect(within(dialog).queryByText('الطلب عند الجهة المالكة الآن', { exact: false })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('switch', { name: /نقلًا عن الجهة المالكة/ })).not.toBeInTheDocument();
  });

  it('with the key the conversation can carry what the owner party said, marked as sent on its behalf', async () => {
    const { calls } = openChat([infoRequest()], [], [key('view'), key('record_owner_reply'), chat('view'), chat('write')]);
    fireEvent.click(await screen.findByText('سؤال للجهة'));
    const box = await screen.findByRole('region', { name: 'المحادثة' });
    fireEvent.click(within(box).getByRole('switch', { name: /نقلًا عن الجهة المالكة/ }));
    fireEvent.change(within(box).getByLabelText('نص الرسالة'), { target: { value: 'وافقوا هاتفيًا' } });
    fireEvent.click(within(box).getByRole('button', { name: 'إرسال' }));
    await waitFor(() => expect(calls).toEqual(['POST {"body":"وافقوا هاتفيًا","parentId":null,"fileIds":[],"onBehalf":true}']));
  });
});


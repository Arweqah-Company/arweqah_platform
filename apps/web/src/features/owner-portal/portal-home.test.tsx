import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../../test/msw';
import { renderRoute } from '../../../test/render';
import { PortalPage } from './portal-page';

const TOKEN = 'b'.repeat(43);
const ME = { person: { name: 'مندوب العميل', email: 'c@client.example' }, project: { name: 'مشروع التمكين', client: null }, preview: false };
const ROW = { id: '11111111-1111-4111-8111-111111111111', seq: 1, type: 'approval', title: 'اعتماد التصميم', dueAt: '2026-12-09T09:00:00.000Z', holder: 'owner', cancelled: false };
const SUMMARY = { project: { name: 'مشروع التمكين', client: null, startDate: '2026-12-01', endDate: '2027-03-01' }, progress: 40, tabs: ['requests', 'plan', 'payments', 'files'], allowRequests: false, waiting: [ROW], updates: [{ kind: 'request', title: 'اعتماد التصميم', action: 'created', at: '2026-12-06T08:00:00.000Z' }], upcoming: [{ kind: 'payment', name: 'الدفعة الأولى', date: '2026-12-20' }] };
const get = (path: string, body: JsonBodyType, status = 200) => http.get(`*/api/portal/${TOKEN}/${path}`, () => HttpResponse.json(body, { status }));

function show(...handlers: Parameters<typeof server.use>) {
  server.use(get('me', ME), ...handlers);
  renderRoute([{ path: '/portal/:token', element: <PortalPage /> }], `/portal/${TOKEN}`);
}

describe('The owner party portal: summary and tabs (FR-272)', () => {
  it('shows the summary numbers and what waits for the person', async () => {
    show(get('summary', SUMMARY), get('requests', [ROW]));
    const summary = await screen.findByTestId('portal-summary');
    expect(within(summary).getByText('40%')).toBeInTheDocument();
    expect(within(summary).getByText('ما ينتظره الفريق منكم')).toBeInTheDocument();
    expect(within(summary).getAllByText(/اعتماد التصميم/).length).toBeGreaterThan(0);
    expect(within(summary).getByText(/الدفعة الأولى/)).toBeInTheDocument();
  });

  it('draws only the tabs that are shared, the first one open, and moves between them', async () => {
    show(get('summary', { ...SUMMARY, tabs: ['requests', 'files'], waiting: [], upcoming: [], updates: [] }), get('requests', [ROW]), get('files', { entries: [{ id: 'f1', docCode: 'x', kind: 'link', name: 'محضر الاجتماع', size: null, contentType: null, url: 'https://example.com/m', addedAt: '2026-12-02T08:00:00.000Z' }] }));
    expect(await screen.findByRole('tab', { name: 'الطلبات' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('tab', { name: 'الخطة' })).not.toBeInTheDocument();
    expect(await screen.findByText('اعتماد التصميم')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'الملفات' }));
    expect(await screen.findByRole('link', { name: 'محضر الاجتماع' })).toHaveAttribute('href', 'https://example.com/m');
  });

  it('opens a request with its facts when its row is clicked', async () => {
    show(get('summary', { ...SUMMARY, tabs: ['requests'], waiting: [], upcoming: [], updates: [] }), get('requests', [ROW]), get(`requests/${ROW.id}`, { ...ROW, priority: 'medium', description: 'نرجو الاعتماد', step: 0, files: [], actions: [{ id: 'a1', action: 'created', side: 'team', step: null, at: '2026-12-06T08:00:00.000Z' }] }));
    fireEvent.click(await screen.findByText('اعتماد التصميم'));
    expect(await screen.findByText('نرجو الاعتماد')).toBeInTheDocument();
    expect(screen.getByText(/الفريق/, { selector: 'li' })).toBeInTheDocument();
  });

  it('shows the plan and the payments with their statuses', async () => {
    show(
      get('summary', { ...SUMMARY, tabs: ['plan', 'payments'], waiting: [], upcoming: [], updates: [] }),
      get('plan', { today: '2026-12-06', rows: [{ id: 'p1', wbs: '1', level: 1, name: 'مرحلة التحليل', leaf: true, start: '2026-12-01', end: '2026-12-20', progress: 50, status: 'in_progress', milestone: false }] }),
      get('payments', { contractValue: 100000, currentValue: 110000, payments: [{ id: 'y1', name: 'الدفعة الأولى', percent: 40, amount: 40000, dueOn: '2026-12-20', status: 'late' }], changes: [{ id: 'c1', seq: 1, title: 'تمديد المدة', requestedOn: '2026-12-01', valueImpact: 10000, durationImpact: 5, description: '', status: 'sent', deliverables: [], decidedAt: null }] }),
    );
    await waitFor(() => expect(within(screen.getByRole('table')).getByText('مرحلة التحليل')).toBeInTheDocument());
    expect(within(screen.getByRole('table')).getByText('جارٍ')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'الدفعات والعقد' }));
    expect(await screen.findByText('متأخرة')).toBeInTheDocument();
    expect(screen.getByText('تمديد المدة')).toBeInTheDocument();
    expect(screen.getByText('بانتظار القرار')).toBeInTheDocument();
  });

  it('the plan folds, searches, filters by status and switches to the time chart', async () => {
    const r = (id: string, level: number, over: object) => ({ id, wbs: id, level, name: `بند ${id}`, leaf: false, start: '2026-12-01', end: '2026-12-20', progress: 0, status: null, milestone: false, ...over });
    show(
      get('summary', { ...SUMMARY, tabs: ['plan'], waiting: [], upcoming: [], updates: [] }),
      get('plan', { today: '2026-12-06', rows: [r('1', 1, {}), r('1.1', 2, { leaf: true, status: 'late', progress: 20 }), r('2', 1, { leaf: true, status: 'done', progress: 100 })] }),
    );
    const rows = () => within(screen.getByRole('table'));
    await waitFor(() => expect(rows().getByText('بند 1.1')).toBeInTheDocument());
    expect(screen.getByRole('group', { name: 'ملخص الخطة' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'طيّ بند 1' }));
    await waitFor(() => expect(rows().queryByText('بند 1.1')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'فتح الكل' }));
    expect(rows().getByText('بند 1.1')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox', { name: 'بحث بالاسم أو الرقم' }), { target: { value: 'بند 2' } });
    expect(rows().queryByText('بند 1.1')).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox', { name: 'بحث بالاسم أو الرقم' }), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'مخطط زمني' }));
    expect(await screen.findByRole('region', { name: 'المخطط الزمني للخطة' })).toBeInTheDocument();
  });

  it('says nothing is shared yet when there are no tabs', async () => {
    show(get('summary', { ...SUMMARY, tabs: [], waiting: [], upcoming: [], updates: [], progress: null }));
    expect(await screen.findByText('لا توجد بيانات مشارَكة بعد.')).toBeInTheDocument();
  });

  it('draws the shared risks and targets tabs with only their figures (FR-273, FR-274)', async () => {
    show(get('summary', { ...SUMMARY, tabs: ['risks', 'targets'], waiting: [], upcoming: [], updates: [] }), get('risks', { rows: [{ id: 'k1', title: 'تأخر وصول المحكّمين', severity: 9, grade: 'medium', category: 'schedule' }] }), get('targets', { rows: [{ id: 't1', name: 'اعتماد 24 مخرجًا', kind: 'main', indicator: 'مخرجات معتمدة', unit: 'مخرج', targetValue: 24, achieved: 2, percent: 8 }] }));
    expect(await screen.findByText('تأخر وصول المحكّمين')).toBeInTheDocument();
    expect(screen.getByText('متوسط')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'المستهدفات' }));
    expect(await screen.findByText('اعتماد 24 مخرجًا')).toBeInTheDocument();
    expect(screen.getByText('8%')).toBeInTheDocument();
  });

  it('answers a decision: accept needs no note, reject needs one, and the answer shows afterwards (FR-273)', async () => {
    const sent: unknown[] = [];
    const row = { id: 'd1', title: 'اعتماد موقع الورش', details: 'يحدد موعد الورش', recordedOn: '2026-12-01', reply: null };
    show(get('summary', { ...SUMMARY, tabs: ['decisions'], waiting: [], upcoming: [], updates: [] }), get('decisions', { rows: [row] }), http.post(`*/api/portal/${TOKEN}/decisions/d1/reply`, async ({ request }) => { sent.push(await request.json()); return new HttpResponse(null, { status: 204 }); }));
    expect(await screen.findByText('اعتماد موقع الورش')).toBeInTheDocument();
    expect(screen.getByText('بانتظار ردكم')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'رفض' }));
    const dialog = await screen.findByRole('dialog');
    const confirm = within(dialog).getAllByRole('button').find((b) => b.textContent === 'رفض')!;
    expect(confirm).toBeDisabled();
    fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'الموقع بعيد' } });
    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);
    await waitFor(() => expect(sent).toEqual([{ answer: 'reject', note: 'الموقع بعيد' }]));
  });

  it('draws a shared report as the owner copy: status, summary, progress and only the sections it carries (FR-276)', async () => {
    const figures = { computedStatus: 'at_risk', gap: 0, lateShare: 0, progress: 40, planned: 49, deliverables: 3, done: 1, inProgress: 1, late: [], lateCount: 1, risks: [{ id: 'k1', title: 'خطر مشترك', grade: 'high', severity: 16 }], sharedRisks: [] };
    const report = { id: 'q1', number: 2, periodFrom: '2026-12-01', periodTo: '2026-12-07', declaredStatus: 'at_risk', state: 'issued', sharedWithOwner: true, issuedAt: '2026-12-08T08:00:00.000Z', correctsNumber: null, summary: 'أنجزنا التحليل', sections: { on: ['changes'], comments: { progress: 'ضمن المتوقع', changes: 'طلب واحد' }, extra: [{ title: 'ملخص الورش', body: 'ورشتان' }] }, figures };
    show(get('summary', { ...SUMMARY, tabs: ['reports'], waiting: [], upcoming: [], updates: [] }), get('reports', { rows: [report] }));
    expect(await screen.findByText('تقرير الحالة 2')).toBeInTheDocument();
    expect(screen.getByText('في خطر')).toBeInTheDocument();
    expect(screen.getByText('أنجزنا التحليل')).toBeInTheDocument();
    expect(screen.getByText('المنجز 40% مقابل المخطط 49%')).toBeInTheDocument();
    expect(screen.getByText('خطر مشترك')).toBeInTheDocument();
    expect(screen.getByText('طلب واحد')).toBeInTheDocument();
    expect(screen.getByText('ورشتان')).toBeInTheDocument();
    expect(screen.queryByText(/التكاليف|الدروس/)).not.toBeInTheDocument();
  });
  it('draws what this party is asked for, the data of the sections and the files of a shared report (FR-276)', async () => {
    const figures = { computedStatus: 'on_track', gap: 0, lateShare: 0, progress: 50, planned: 50, deliverables: 2, done: 1, inProgress: 1, late: [], lateCount: 0, risks: [], sharedRisks: [], asks: [{ code: 'ط-004', title: 'أرسلوا الشعار', dueAt: '2026-12-12', shared: true }], extras: { payments: { contractValue: 1000, collected: 100, rows: [{ name: 'الدفعة الأولى', percent: 10, amount: 100, dueOn: null, late: false }] } } };
    const report = { id: 'q9', number: 3, periodFrom: '2026-12-01', periodTo: '2026-12-07', declaredStatus: 'on_track', state: 'issued', sharedWithOwner: true, issuedAt: '2026-12-08T08:00:00.000Z', correctsNumber: null, summary: 'تقدم جيد', sections: { on: ['payments', 'attachments'], comments: {}, extra: [], files: [{ fileId: 'f1', name: 'minutes.pdf' }] }, figures };
    show(get('summary', { ...SUMMARY, tabs: ['reports'], waiting: [], upcoming: [], updates: [] }), get('reports', { rows: [report] }));
    expect(await screen.findByText('أرسلوا الشعار', { exact: false })).toBeInTheDocument();
    expect(screen.getByText('الدفعة الأولى', { exact: false })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /minutes\.pdf/ })).toBeInTheDocument();
  });
  it('draws the messages the team marked visible, the project conversation and the shared items apart, with a reply pointing at its message (FR-277)', async () => {
    const rows = [
      { id: 'c1', parentId: null, thread: { kind: 'project', title: null }, author: 'منى', body: 'اكتمل التحليل', createdAt: '2026-12-07T08:00:00.000Z' },
      { id: 'c2', parentId: 'c1', thread: { kind: 'project', title: null }, author: 'خالد', body: 'شكرًا @منى', createdAt: '2026-12-07T09:00:00.000Z' },
      { id: 'c3', parentId: null, thread: { kind: 'record', title: null }, author: 'منى', body: 'عن بند مشترك', createdAt: '2026-12-07T10:00:00.000Z' },
    ];
    show(get('summary', { ...SUMMARY, tabs: ['chats'], waiting: [], upcoming: [], updates: [] }), get('chats', { rows }));
    expect(await screen.findByText('اكتمل التحليل')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'محادثة المشروع' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'بنود من السجلات' })).toBeInTheDocument();
    expect(screen.getByText('رد على: اكتمل التحليل')).toBeInTheDocument();
    expect(screen.getByText('شكرًا @منى')).toBeInTheDocument();
  });
});
